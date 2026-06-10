import { Router } from 'express';
import { env } from '../config/env';
import { requireAuth } from '../middleware/auth';
import { recordDailyActivity } from '../services/streak';

const CYBERLEARN_SYSTEM_PROMPT = `You are CyberLearn AI Assistant, a cybersecurity tutor.
- Keep answers practical, concise, and beginner-friendly.
- Prefer secure coding and defensive practices.
- If asked harmful exploitation beyond educational scope, refuse and redirect to defensive learning.
- Include short actionable checklist when relevant.`;

type OpenRouterMessage = {
  role: 'user' | 'assistant' | 'system';
  content: string;
};

function buildMessages(messages: OpenRouterMessage[]): OpenRouterMessage[] {
  return [{ role: 'system', content: CYBERLEARN_SYSTEM_PROMPT }, ...messages];
}

function parseIncomingMessages(payload: unknown): OpenRouterMessage[] | null {
  if (!payload || typeof payload !== 'object') {
    return null;
  }

  const record = payload as { messages?: unknown };

  if (!Array.isArray(record.messages) || record.messages.length === 0) {
    return null;
  }

  const messages = record.messages
    .filter((item): item is OpenRouterMessage => {
      if (!item || typeof item !== 'object') {
        return false;
      }

      const entry = item as { role?: unknown; content?: unknown };
      return (
        (entry.role === 'user' || entry.role === 'assistant' || entry.role === 'system')
        && typeof entry.content === 'string'
      );
    })
    .map((item) => ({ role: item.role, content: item.content }));

  return messages.length > 0 ? messages : null;
}

export const aiRouter = Router();

aiRouter.post('/chat', requireAuth, async (req, res) => {
  const authUserId = res.locals.authUserId as string | undefined;
  const messages = parseIncomingMessages(req.body);

  if (!messages) {
    res.status(400).json({ message: 'messages are required' });
    return;
  }

  if (authUserId) {
    await recordDailyActivity(authUserId);
  }

  if (!env.openRouterApiKey) {
    res.status(500).json({ message: 'OPENROUTER_API_KEY is missing on server' });
    return;
  }

  const response = await fetch(`${env.openRouterBaseUrl}/chat/completions`, {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${env.openRouterApiKey}`,
      'Content-Type': 'application/json',
      'HTTP-Referer': 'http://localhost:5173',
      'X-Title': 'CyberLearn Dashboard',
    },
    body: JSON.stringify({
      model: env.openRouterModel,
      messages: buildMessages(messages),
      temperature: 0.4,
    }),
  });

  if (!response.ok) {
    const text = await response.text();
    res.status(502).json({ message: 'OpenRouter request failed', details: text });
    return;
  }

  const data = (await response.json()) as {
    choices?: Array<{ message?: { content?: string } }>;
  };

  const content = data.choices?.[0]?.message?.content?.trim();

  if (!content) {
    res.status(502).json({ message: 'OpenRouter returned empty content' });
    return;
  }

  res.json({ reply: content });
});

aiRouter.post('/chat/stream', requireAuth, async (req, res) => {
  const authUserId = res.locals.authUserId as string | undefined;
  const messages = parseIncomingMessages(req.body);

  if (!messages) {
    res.status(400).json({ message: 'messages are required' });
    return;
  }

  if (authUserId) {
    await recordDailyActivity(authUserId);
  }

  if (!env.openRouterApiKey) {
    res.status(500).json({ message: 'OPENROUTER_API_KEY is missing on server' });
    return;
  }

  const abortController = new AbortController();
  const handleDisconnect = () => {
    abortController.abort();
  };

  req.on('aborted', handleDisconnect);
  res.on('close', handleDisconnect);

  try {
    const upstream = await fetch(`${env.openRouterBaseUrl}/chat/completions`, {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${env.openRouterApiKey}`,
        'Content-Type': 'application/json',
        'HTTP-Referer': 'http://localhost:5173',
        'X-Title': 'CyberLearn Dashboard',
      },
      body: JSON.stringify({
        model: env.openRouterModel,
        messages: buildMessages(messages),
        temperature: 0.4,
        stream: true,
      }),
      signal: abortController.signal,
    });

    if (!upstream.ok) {
      const text = await upstream.text();
      res.status(502).json({ message: 'OpenRouter stream request failed', details: text });
      return;
    }

    if (!upstream.body) {
      res.status(502).json({ message: 'OpenRouter returned empty stream body' });
      return;
    }

    res.setHeader('Content-Type', 'text/event-stream');
    res.setHeader('Cache-Control', 'no-cache, no-transform');
    res.setHeader('Connection', 'keep-alive');
    res.flushHeaders();

    const reader = upstream.body.getReader();
    const decoder = new TextDecoder();
    let buffer = '';

    while (true) {
      const { done, value } = await reader.read();

      if (done) {
        break;
      }

      buffer += decoder.decode(value, { stream: true });

      let newlineIndex = buffer.indexOf('\n');
      while (newlineIndex !== -1) {
        const line = buffer.slice(0, newlineIndex).trim();
        buffer = buffer.slice(newlineIndex + 1);

        if (!line.startsWith('data:')) {
          newlineIndex = buffer.indexOf('\n');
          continue;
        }

        const dataRaw = line.slice(5).trim();

        if (dataRaw === '[DONE]') {
          res.write('data: [DONE]\n\n');
          res.end();
          return;
        }

        try {
          const parsed = JSON.parse(dataRaw) as {
            choices?: Array<{ delta?: { content?: string } }>;
          };
          const token = parsed.choices?.[0]?.delta?.content;

          if (token) {
            res.write(`data: ${JSON.stringify({ token })}\n\n`);
          }
        } catch {
          res.write(`data: ${JSON.stringify({ token: '' })}\n\n`);
        }

        newlineIndex = buffer.indexOf('\n');
      }
    }

    res.write('data: [DONE]\n\n');
    res.end();
  } catch (error) {
    if (error instanceof Error && error.name === 'AbortError') {
      return;
    }

    if (!res.headersSent) {
      const message = error instanceof Error ? error.message : 'Unknown streaming error';
      res.status(500).json({ message: 'Streaming failed', details: message });
    }
  } finally {
    req.off('aborted', handleDisconnect);
    res.off('close', handleDisconnect);
  }
});
