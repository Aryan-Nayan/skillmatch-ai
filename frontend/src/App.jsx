import { useState } from "react";
import { useDropzone } from "react-dropzone";

function App() {

  const [jobRole, setJobRole] = useState("");
  const [experience, setExperience] = useState(0);
  const [file, setFile] = useState(null);
  const [loading, setLoading] = useState(false);

  const [analysis, setAnalysis] = useState(null);
  const [prioritySkills, setPrioritySkills] = useState([]);
  const [selectedSkill, setSelectedSkill] = useState(null);

  const [showResult, setShowResult] = useState(false);

  const onDrop = (acceptedFiles) => {
    setFile(acceptedFiles[0]);
  };

  const { getRootProps, getInputProps } = useDropzone({
    accept: {
      "application/pdf": [],
      "application/msword": [],
      "application/vnd.openxmlformats-officedocument.wordprocessingml.document": []
    },
    onDrop
  });

  const handleAnalyze = async () => {

    if (!file || !jobRole) {
      alert("Please enter job role and upload resume");
      return;
    }

    setLoading(true);

    const formData = new FormData();
    formData.append("resume", file);
    formData.append("jobRole", jobRole);
    formData.append("experience", experience);

    try {

      const response = await fetch("https://skillmatch-backend-f50s.onrender.com/analyze", {
      method: "POST",
      body: formData
      });

      const data = await response.json();

      setAnalysis(data.analysis);

      const skills = data.prioritySkills || [];

      setPrioritySkills(skills);

      if (skills.length > 0) {
        setSelectedSkill(skills[0]);
      }

      setShowResult(true);

    } catch (error) {

      console.error(error);
      alert("Server connection failed");

    }

    setLoading(false);
  };

  if (showResult && analysis) {

    const score = Math.round(analysis.skillMatch);
    const projectScore = Math.round(analysis.projectRelevance);
    const eduScore = Math.round(analysis.educationMatch);
    const grammarScore = Math.round(analysis.grammarScore);

    const activeSkill = selectedSkill || prioritySkills[0];

    return (

      <div className="min-h-screen bg-gradient-to-br from-indigo-100 via-white to-purple-100 p-10">

        <div className="max-w-7xl mx-auto space-y-8">

          {/* HEADER */}

          <div className="flex justify-between items-center">

            <h1 className="text-3xl font-bold text-indigo-700">
              SkillMatch AI Result
            </h1>

            <button
              onClick={() => {
                setShowResult(false);
                setAnalysis(null);
                setFile(null);
                setPrioritySkills([]);
                setSelectedSkill(null);
              }}
              className="bg-indigo-600 text-white px-5 py-2 rounded-lg hover:bg-indigo-700"
            >
              Analyze Another Resume
            </button>

          </div>

          {/* TOP GRID */}

          <div className="grid md:grid-cols-2 gap-6">

            <div className="bg-white p-10 rounded-2xl shadow-lg text-center">

              <h2 className="text-2xl font-bold mb-6">
                Match Score
              </h2>

              <div className="w-48 h-48 mx-auto rounded-full bg-gradient-to-br from-indigo-500 to-purple-500 flex items-center justify-center text-white text-5xl font-bold">
                {score}%
              </div>

              <p className="text-gray-500 mt-4">
                Improve missing skills to increase match score.
              </p>

            </div>

            <div className="bg-white p-8 rounded-2xl shadow-lg">

              <h2 className="text-2xl font-bold mb-6">
                Skills Analysis
              </h2>

              <h3 className="text-green-600 font-semibold mb-2">
                Matched Skills
              </h3>

              <div className="flex flex-wrap gap-2 mb-6">

                {analysis.matchedSkills?.map((skill, i) => (
                  <span
                    key={i}
                    className="bg-green-100 text-green-700 px-3 py-1 rounded-full text-sm"
                  >
                    {skill}
                  </span>
                ))}

              </div>

              <h3 className="text-red-600 font-semibold mb-2">
                Missing Skills
              </h3>

              <div className="flex flex-wrap gap-2 mb-6">

                {analysis.missingSkills?.map((skill, i) => (
                  <span
                    key={i}
                    className="bg-red-100 text-red-700 px-3 py-1 rounded-full text-sm"
                  >
                    {skill}
                  </span>
                ))}

              </div>

              <h3 className="text-blue-600 font-semibold mb-2">
                Extra Skills
              </h3>

              <div className="flex flex-wrap gap-2">

                {analysis.extraSkills?.map((skill, i) => (
                  <span
                    key={i}
                    className="bg-blue-100 text-blue-700 px-3 py-1 rounded-full text-sm"
                  >
                    {skill}
                  </span>
                ))}

              </div>

            </div>

          </div>

          {/* METRIC CARDS */}

          <div className="grid md:grid-cols-3 gap-6">

            <div className="bg-white p-6 rounded-xl shadow text-center">
              <h3 className="font-semibold text-gray-600">Project Relevance</h3>
              <p className="text-4xl font-bold text-indigo-600 mt-2">{projectScore}%</p>
            </div>

            <div className="bg-white p-6 rounded-xl shadow text-center">
              <h3 className="font-semibold text-gray-600">Education Match</h3>
              <p className="text-4xl font-bold text-indigo-600 mt-2">{eduScore}%</p>
            </div>

            <div className="bg-white p-6 rounded-xl shadow text-center">
              <h3 className="font-semibold text-gray-600">Grammar Score</h3>
              <p className="text-4xl font-bold text-indigo-600 mt-2">{grammarScore}%</p>
            </div>

          </div>

          {/* FEEDBACK */}

          <div className="grid md:grid-cols-2 gap-6">

            <div className="bg-white p-6 rounded-xl shadow">
              <h3 className="font-bold mb-2">Project Feedback</h3>
              <p className="text-gray-600">{analysis.projectFeedback}</p>
            </div>

            <div className="bg-white p-6 rounded-xl shadow">
              <h3 className="font-bold mb-2">Education Feedback</h3>
              <p className="text-gray-600">{analysis.educationFeedback}</p>
            </div>

          </div>

          {/* GRAMMAR */}

          <div className="bg-white p-6 rounded-xl shadow">

            <h3 className="font-bold mb-4">Grammar Suggestions</h3>

            <ul className="list-disc pl-6 space-y-2 text-gray-600">

              {analysis.grammarCorrections?.map((item, i) => (
                <li key={i}>{item}</li>
              ))}

            </ul>

          </div>

          {/* LEARNING RESOURCES */}

          {prioritySkills.length > 0 && (

            <div className="bg-white rounded-2xl shadow-lg p-8">

              <h2 className="text-2xl font-bold mb-6 text-indigo-700">
                Learning Resources
              </h2>

              <div className="grid md:grid-cols-2 gap-8">

                <div className="space-y-3">

                  {prioritySkills.map((skill, i) => (

                    <button
                      key={i}
                      onClick={() => setSelectedSkill(skill)}
                      className={`w-full text-left px-4 py-3 rounded-lg border ${
                        activeSkill?.skill === skill.skill
                          ? "bg-indigo-100 border-indigo-500"
                          : "hover:bg-gray-100"
                      }`}
                    >
                      {skill.skill}
                    </button>

                  ))}

                </div>

                {activeSkill && (

                  <div className="space-y-5">

                    <h3 className="text-xl font-bold capitalize">
                      {activeSkill.skill}
                    </h3>

                    <div className="bg-green-50 p-4 rounded-lg">

                      <p className="font-semibold text-green-700 mb-2">
                        Official Documentation
                      </p>

                      <a
                        href={activeSkill.docs}
                        target="_blank"
                        rel="noreferrer"
                        className="text-indigo-600 underline"
                      >
                        {activeSkill.docs}
                      </a>

                    </div>

                    <div className="bg-indigo-50 p-4 rounded-lg">

                      <p className="font-semibold text-indigo-700 mb-3">
                        Free Video Tutorials
                      </p>

                      <ul className="space-y-2">

                        {activeSkill.videos?.map((video, i) => (

                          <li key={i}>
                            <a
                              href={video.url}
                              target="_blank"
                              rel="noreferrer"
                              className="text-indigo-600 hover:underline"
                            >
                              {video.title}
                            </a>
                          </li>

                        ))}

                      </ul>

                    </div>

                  </div>

                )}

              </div>

            </div>

          )}

        </div>

      </div>

    );
  }

  /* UPLOAD SCREEN */

  return (

    <div className="min-h-screen bg-gradient-to-br from-indigo-100 via-white to-purple-100 flex flex-col items-center">

      <header className="w-full py-6 shadow bg-white">

        <div className="max-w-6xl mx-auto flex justify-between items-center px-6">

          <h1 className="text-2xl font-bold text-indigo-600">
            SkillMatch AI
          </h1>

          <p className="text-gray-500 text-sm">
            AI Resume Role Analyzer
          </p>

        </div>

      </header>

      <div className="bg-white shadow-xl rounded-2xl p-10 mt-16 w-full max-w-2xl">

        <h2 className="text-3xl font-bold text-gray-800 mb-8 text-center">
          Analyze Resume for Job Fit
        </h2>

        <div className="space-y-6">

          <input
            type="text"
            placeholder="Backend Developer"
            value={jobRole}
            onChange={(e) => setJobRole(e.target.value)}
            className="w-full border rounded-lg p-3"
          />

          <div
            {...getRootProps()}
            className="border-2 border-dashed border-indigo-400 rounded-xl p-10 text-center cursor-pointer hover:bg-indigo-50"
          >
            <input {...getInputProps()} />
            Drag & drop resume or click to upload
          </div>

          {file && (
            <p className="text-green-600 text-sm">
              Selected file: {file.name}
            </p>
          )}

          <button
            onClick={handleAnalyze}
            className="w-full bg-indigo-600 text-white py-3 rounded-lg hover:bg-indigo-700"
          >
            {loading ? "Analyzing..." : "Analyze Resume"}
          </button>

        </div>

      </div>

    </div>

  );
}

export default App;