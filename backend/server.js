require("dotenv").config();
const { google } = require("googleapis");
const express = require("express");
const cors = require("cors");
const multer = require("multer");
const fs = require("fs");
const pdfParse = require("pdf-parse");
const db = require("./firebase");
const { runAI } = require("./aiService");

const app = express();

app.use(cors());
app.use(express.json());

const upload = multer({ dest: "uploads/" });

/* ---------------- ROOT TEST ---------------- */

app.get("/", (req, res) => {
  res.send("Backend is running");
});

/* ---------------- FIREBASE FUNCTIONS ---------------- */

async function getJobRoleSkills(jobRole) {

  const normalizedRole = jobRole.toLowerCase().trim();
  const roleId = normalizedRole.replace(/\s+/g, "_");

  const doc = await db.collection("job_roles").doc(roleId).get();

  if (doc.exists) {
    console.log("Skills loaded from Firebase");
    return doc.data().skills;
  }

  return null;
}

async function storeJobRoleSkills(jobRole, skills) {

  const normalizedRole = jobRole.toLowerCase().trim();
  const roleId = normalizedRole.replace(/\s+/g, "_");

  const normalizedSkills = skills.map(s => s.toLowerCase());

  await db.collection("job_roles").doc(roleId).set({
    role: normalizedRole,
    skills: normalizedSkills
  });

  console.log("Skills stored in Firebase");
}

/* ---------------- GENERATE ROLE SKILLS ---------------- */

async function generateSkillsForRole(jobRole) {

  const prompt = `
List the 12 most important technical skills required for a modern ${jobRole} role.

Rules:
- only technical skills
- lowercase
- return ONLY JSON array
- no explanation

Example:
["javascript","node.js","sql"]
`;

  const aiResponse = await runAI(prompt);

  console.log("AI raw response:", aiResponse);

  try {

    const match = aiResponse.match(/\[.*\]/s);

    if (!match) throw new Error("No JSON array found");

    return JSON.parse(match[0]);

  } catch (error) {

    console.log("AI parsing failed:", error);
    return [];

  }

}

/* ---------------- JSON EXTRACTOR ---------------- */

function extractJSON(text) {

  const firstBrace = text.indexOf("{");
  const lastBrace = text.lastIndexOf("}");

  if (firstBrace === -1 || lastBrace === -1) {
    throw new Error("No JSON found");
  }

  const jsonString = text.slice(firstBrace, lastBrace + 1);

  return JSON.parse(jsonString);
}

/* ---------------- FULL RESUME EVALUATION ---------------- */

async function evaluateResume(jobRole, requiredSkills, resumeText) {

  const prompt = `
You are an AI hiring evaluator.

Job Role:
${jobRole}

Required Skills (ONLY compare with these):
${requiredSkills.join(", ")}

Candidate Resume:
${resumeText}

TASKS:

1. Identify which REQUIRED SKILLS appear in the resume.
2. Identify which REQUIRED SKILLS are missing.
3. Identify EXTRA skills in the resume that are NOT required for this role.

Then evaluate:

- Skill match percentage
- Project relevance
- Education relevance
- Grammar quality

Return ONLY JSON.

Format:

{
 "skillMatch": 0,
 "projectRelevance": 0,
 "educationMatch": 0,
 "grammarScore": 0,
 "matchedSkills": [],
 "missingSkills": [],
 "extraSkills": [],
 "projectFeedback": "",
 "educationFeedback": "",
 "grammarCorrections": []
}

Rules:

- matchedSkills must ONLY come from requiredSkills
- missingSkills must ONLY come from requiredSkills
- extraSkills must be resume skills NOT in requiredSkills
- all skills lowercase
- scores must be 0-100
- grammarCorrections must be short bullet style
- DO NOT output anything outside JSON
`;

  const aiResponse = await runAI(prompt);

  console.log("AI evaluation raw:", aiResponse);

  try {

    const result = extractJSON(aiResponse);
    return result;

  } catch (error) {

    console.log("Evaluation parsing failed:", error);

    return {
      skillMatch: 0,
      projectRelevance: 0,
      educationMatch: 0,
      grammarScore: 0,
      matchedSkills: [],
      missingSkills: [],
      extraSkills: [],
      projectFeedback: "",
      educationFeedback: "",
      grammarCorrections: []
    };

  }

}
/* ---------------- PRIORITY SKILLS + DOC LINKS ---------------- */

async function getPrioritySkillsWithDocs(jobRole, missingSkills) {

  if (!missingSkills || missingSkills.length === 0) {
    return [];
  }

  const prompt = `
You are a senior software engineering mentor.

From the following missing skills for a ${jobRole} role,
select the 3 MOST IMPORTANT skills the candidate should learn first.

For EACH skill also provide the OFFICIAL documentation website.

Rules:
- pick exactly 3 skills
- docs must be official documentation
- return ONLY JSON
- no explanation

Missing Skills:
${missingSkills.join(", ")}

Return format:

{
 "prioritySkills":[
   {
     "skill":"docker",
     "docs":"https://docs.docker.com"
   }
 ]
}
`;

  const aiResponse = await runAI(prompt);

  console.log("Priority skills raw:", aiResponse);

  try {

    const result = extractJSON(aiResponse);

    if (!result.prioritySkills) {
      return [];
    }

    return result.prioritySkills;

  } catch (error) {

    console.log("Priority skills parsing failed:", error);
    return [];

  }

}
/* ---------------- YOUTUBE VIDEO FETCH ---------------- */

const youtube = google.youtube({
  version: "v3",
  auth: process.env.YOUTUBE_API_KEY
});

async function getYouTubeVideos(skill) {

  try {

    const response = await youtube.search.list({
     part: "snippet",
     q: `${skill} tutorial`,
     maxResults: 3,
     type: "video",
     videoEmbeddable: "true"
    });

    const videos = response.data.items.slice(0,3).map(video => ({
      title: video.snippet.title,
      url: `https://www.youtube.com/watch?v=${video.id.videoId}`
    }));

    return videos;

  } catch (error) {

    console.log("YouTube API error:", error);
    return [];

  }

}
/* ---------------- ADD VIDEOS TO SKILLS ---------------- */

async function enrichSkillsWithVideos(prioritySkills) {

  const result = [];

  for (const skillData of prioritySkills) {

    const videos = await getYouTubeVideos(skillData.skill);

    result.push({
      skill: skillData.skill,
      docs: skillData.docs,
      videos
    });

  }

  return result;

}

/* ---------------- ANALYZE ROUTE ---------------- */

app.post("/analyze", upload.single("resume"), async (req, res) => {

  const jobRole = req.body.jobRole;
  const experience = req.body.experience;

  console.log("Job Role:", jobRole);
  console.log("Experience:", experience);

  if (!req.file) {
    return res.status(400).json({ message: "No resume uploaded" });
  }

  console.log("Uploaded file:", req.file.originalname);

  try {

    /* -------- Extract Resume Text -------- */

    const fileBuffer = fs.readFileSync(req.file.path);
    const pdfData = await pdfParse(fileBuffer);
    const resumeText = pdfData.text;

    console.log("--------- RESUME TEXT ---------");
    console.log(resumeText.substring(0, 500));
    console.log("--------- END TEXT ---------");

    /* -------- Get Required Skills -------- */

    let requiredSkills = await getJobRoleSkills(jobRole);

    if (!requiredSkills) {

      console.log("Role not found → generating skills using AI");

      requiredSkills = await generateSkillsForRole(jobRole);

      await storeJobRoleSkills(jobRole, requiredSkills);

    }

    console.log("Required Skills:", requiredSkills);

    /* -------- AI Resume Evaluation -------- */

    const analysis = await evaluateResume(
      jobRole,
      requiredSkills,
      resumeText
    );
    console.log("Analysis Result:", JSON.stringify(analysis, null, 2));
    /* -------- PRIORITY SKILLS -------- */

    let prioritySkills = [];

    if (analysis.missingSkills && analysis.missingSkills.length > 0) {

    const prioritySkillsRaw = await getPrioritySkillsWithDocs(
       jobRole,
       analysis.missingSkills
    );

  prioritySkills = await enrichSkillsWithVideos(prioritySkillsRaw);

}

    console.log("Priority Skills:", JSON.stringify(prioritySkills, null, 2));

    /* -------- Send Result -------- */

    res.json({
  role: jobRole,
  requiredSkills,
  analysis,
  prioritySkills
});

  } catch (error) {

    console.error("Processing error:", error);

    res.status(500).json({
      message: "Failed to process resume"
    });

  }

});

/* ---------------- SERVER START ---------------- */

const PORT = process.env.PORT || 5000;

app.listen(PORT, () => {
  console.log(`Server running on port ${PORT}`);
});