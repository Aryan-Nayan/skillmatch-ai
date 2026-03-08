const fetch = require("node-fetch");

const CLOUDFLARE_ACCOUNT_ID = "fcac2bc82a21c622fe2e1beb536bb606";
const CLOUDFLARE_API_TOKEN = "PrgwKnBRCNmvAxgymw-lfdQZdGQrsi84ipz-LJ46";

const MODEL = "@cf/meta/llama-3-8b-instruct";

async function runAI(prompt) {

  const response = await fetch(
    `https://api.cloudflare.com/client/v4/accounts/${CLOUDFLARE_ACCOUNT_ID}/ai/run/${MODEL}`,
    {
      method: "POST",
      headers: {
        Authorization: `Bearer ${CLOUDFLARE_API_TOKEN}`,
        "Content-Type": "application/json"
      },
      body: JSON.stringify({
        messages: [
          {
            role: "user",
            content: prompt
          }
        ]
      })
    }
  );

  const result = await response.json();

  return result.result.response;

}

module.exports = { runAI };