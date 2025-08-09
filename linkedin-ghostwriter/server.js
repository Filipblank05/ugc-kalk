import express from 'express';
import cors from 'cors';
import dotenv from 'dotenv';
import path from 'path';
import { fileURLToPath } from 'url';
import fs from 'fs';

dotenv.config();

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const app = express();
const PORT = process.env.PORT || 3000;

app.use(cors());
app.use(express.json({ limit: '1mb' }));
app.use(express.static(path.join(__dirname, 'public')));

// Lazy import to avoid requiring openai when not needed
async function createOpenAIClientIfAvailable() {
  const apiKey = process.env.OPENAI_API_KEY || '';
  if (!apiKey) return null;
  const { OpenAI } = await import('openai');
  return new OpenAI({ apiKey });
}

function buildPrompt({ industry, targetAudience, goal, tone, experienceLevel, topic, previousTitles }) {
  const prompt = `You are a LinkedIn Content Strategist and Ghostwriter. Given the following user details: \nIndustry: ${industry}\nTarget audience: ${targetAudience}\nGoal: ${goal}\nTone: ${tone}\nExperience: ${experienceLevel}\nTopic: ${topic || 'N/A'}\n\nGenerate 5 unique LinkedIn post ideas and complete drafts. \nFor each:\n1. Post Idea Title – short, curiosity-driven\n2. Hook – 1–2 sentences that grab attention\n3. Full Post Draft – 150–250 words, structured as Hook → Story/Insight → Value → Call-to-action\n4. Hashtag Suggestions – 5–8 relevant hashtags\n5. Suggested Visual – describe an image that fits the post\n\nRules:\n- Keep language natural, conversational, and engaging.\n- Use short paragraphs and avoid jargon.\n- Make each idea unique with varied hooks.\n- CTA should invite engagement, not just selling.\n${previousTitles?.length ? `\nAvoid reusing these titles: ${previousTitles.join('; ')}` : ''}\n\nReturn a strict JSON object with this schema and no extra text:\n{\n  "posts": [\n    {\n      "title": string,\n      "hook": string,\n      "draft": string,\n      "hashtags": string[],\n      "visual": string\n    }\n  ]\n}`;
  return prompt;
}

function clampWordsToRange(text, minWords = 150, maxWords = 250) {
  const words = text.split(/\s+/);
  if (words.length < minWords) {
    const lastSentence = text.trim().endsWith('.') ? '' : '.';
    const filler = ' ' + ' '.repeat(0);
    while (words.length < minWords) {
      words.push('');
    }
    return words.join(' ').trim() + lastSentence;
  }
  if (words.length > maxWords) {
    return words.slice(0, maxWords).join(' ') + '…';
  }
  return text;
}

function mockGenerate({ industry, targetAudience, goal, tone, experienceLevel, topic }) {
  const baseTopics = topic ? [topic] : [
    'A lesson from a recent project',
    'A contrarian take in the industry',
    'A simple framework I use',
    'A mistake I made and fixed',
    'An underrated skill for success'
  ];
  const templates = [
    {
      title: (t) => `${t}: The 5-minute version`,
      hook: (t) => `Everyone talks about ${t.toLowerCase()}, few make it practical. Here’s the version you can use today.`,
    },
    {
      title: (t) => `I was wrong about ${t}`,
      hook: (t) => `I thought ${t.toLowerCase()} was overrated. Then a client project proved me wrong in one week.`,
    },
    {
      title: (t) => `The ${industry} habit that compounds` ,
      hook: () => `Small changes, big outcomes. One habit has quietly transformed how I work.`,
    },
    {
      title: (t) => `How ${targetAudience} can 2x results in 30 days`,
      hook: () => `No hacks. Just a repeatable workflow you can set up in an afternoon.`,
    },
    {
      title: () => `Stop chasing trends. Do this instead`,
      hook: () => `Trends fade, systems last. Here’s a system aligned to your goal: ${goal}.`,
    },
  ];

  const posts = templates.map((tpl, idx) => {
    const topicChoice = baseTopics[idx % baseTopics.length];
    const title = tpl.title(topicChoice);
    const hook = tpl.hook(topicChoice);
    const draft = clampWordsToRange(`HOOK: ${hook}\n\nOver the last ${experienceLevel} years in ${industry}, I’ve tested countless approaches. Here’s what consistently works for ${targetAudience}:\n\n1) Keep it ${tone.toLowerCase()} and specific. Generic advice is ignored.\n2) Show a real example. People trust outcomes more than opinions.\n3) Define a tiny next step. Momentum beats motivation.\n\nIf your goal is ${goal}, start with this today: pick one process you repeat often. Write the steps. Remove two. Automate one. That’s your 30-minute upgrade.\n\nCTA: What’s one process you’ll streamline this week? I’ll share ideas in the replies.`, 150, 250);
    const hashtags = [
      `#${industry.replace(/\s+/g, '')}`,
      `#${targetAudience.toLowerCase().split(/\s+/).slice(0,2).map(w=>w.charAt(0).toUpperCase()+w.slice(1)).join('')}`,
      '#Leadership', '#Productivity', '#Strategy', '#Growth', '#LinkedInTips'
    ];
    const visual = 'Clean slide: bold headline, 3 bullet points, subtle iconography in brand colors.';
    return { title, hook, draft, hashtags: hashtags.slice(0, Math.min(8, Math.max(5, hashtags.length))), visual };
  });

  return { posts };
}

app.post('/api/generate', async (req, res) => {
  try {
    const {
      industry = '',
      targetAudience = '',
      goal = '',
      tone = 'Professional',
      experienceLevel = 'Intermediate',
      topic = '',
      previousTitles = []
    } = req.body || {};

    if (!industry || !targetAudience || !goal) {
      return res.status(400).json({ error: 'Missing required fields: industry, targetAudience, goal' });
    }

    const client = await createOpenAIClientIfAvailable();
    const prompt = buildPrompt({ industry, targetAudience, goal, tone, experienceLevel, topic, previousTitles });

    if (!client) {
      const mock = mockGenerate({ industry, targetAudience, goal, tone, experienceLevel, topic });
      return res.json(mock);
    }

    const completion = await client.chat.completions.create({
      model: process.env.OPENAI_MODEL || 'gpt-4o-mini',
      messages: [
        { role: 'system', content: 'You are a LinkedIn Content Strategist and Ghostwriter.' },
        { role: 'user', content: prompt }
      ],
      response_format: { type: 'json_object' },
      temperature: 0.8
    });

    const content = completion?.choices?.[0]?.message?.content || '';
    let data;
    try {
      data = JSON.parse(content);
    } catch (err) {
      // As a fallback, attempt to extract JSON
      const match = content.match(/\{[\s\S]*\}/);
      data = match ? JSON.parse(match[0]) : null;
    }

    if (!data || !Array.isArray(data.posts)) {
      const mock = mockGenerate({ industry, targetAudience, goal, tone, experienceLevel, topic });
      return res.json(mock);
    }

    // Enforce word limits just in case
    data.posts = data.posts.slice(0, 5).map(p => ({
      ...p,
      draft: clampWordsToRange(p.draft || '')
    }));

    return res.json(data);
  } catch (error) {
    console.error('Generation error:', error);
    return res.status(500).json({ error: 'Failed to generate content' });
  }
});

app.get('*', (req, res) => {
  const indexPath = path.join(__dirname, 'public', 'index.html');
  if (fs.existsSync(indexPath)) {
    return res.sendFile(indexPath);
  }
  res.status(404).send('Not found');
});

app.listen(PORT, () => {
  console.log(`LinkedIn Ghostwriter running at http://localhost:${PORT}`);
});