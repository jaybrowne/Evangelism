import { randomUUID } from 'node:crypto';
import { mkdir, open, readFile, rename, rm, writeFile } from 'node:fs/promises';
import { dirname, resolve } from 'node:path';
import type { IncomingMessage, ServerResponse } from 'node:http';
import type { Plugin } from 'vite';
import { emptyLocalData, localDataSchema } from './src/repositories/localData';

const maxBytes = 10 * 1024 * 1024;
let writes = Promise.resolve();

async function readData(dataPath: string) {
  let contents: string;
  try {
    contents = await readFile(dataPath, 'utf8');
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code === 'ENOENT') return emptyLocalData();
    throw error;
  }
  const parsed = JSON.parse(contents) as any;
  // Add emailSettings if missing (backward compatibility with older data files)
  if (parsed.emailSettings === undefined) {
    parsed.emailSettings = null;
  }
  
  // Migrate old address format to split address fields
  if (parsed.contacts && Array.isArray(parsed.contacts)) {
    for (const contact of parsed.contacts) {
      // If addressLine1 is missing/undefined, try to migrate from old 'address' field
      if (!contact.addressLine1 || typeof contact.addressLine1 !== 'string') {
        if (contact.address && typeof contact.address === 'string') {
          // Parse the old address format: "Street\nCity, State ZIP" or similar
          const lines = contact.address.split('\n').map((line: string) => line.trim()).filter((line: string) => line);
          
          if (lines.length > 0) {
            contact.addressLine1 = lines[0] || '';
            contact.addressLine2 = lines.length > 1 ? lines[1] : '';
          } else {
            contact.addressLine1 = '';
            contact.addressLine2 = '';
          }
        } else {
          contact.addressLine1 = '';
          contact.addressLine2 = '';
        }
      }
      
      // Remove the old 'address' field if it exists (strict schema doesn't allow it)
      delete contact.address;
      
      // Ensure all required address fields exist as strings
      if (typeof contact.addressLine1 !== 'string') contact.addressLine1 = '';
      if (typeof contact.addressLine2 !== 'string') contact.addressLine2 = '';
      if (typeof contact.city !== 'string') contact.city = '';
      if (typeof contact.state !== 'string') contact.state = '';
      if (typeof contact.zip !== 'string') contact.zip = '';
      
      // Ensure all other fields exist as strings if missing
      const schema = {
        dateAdded: '', type: '', sendCompassionCards: '', cardTypes: '', name: '',
        email: '', phone: '', cardNumber: '', few: '', memberContact: '',
        amcContact: '', description: '', familyStatus: '', cardsWeek1: '',
        cardsWeek2: '', cardsWeek3: '', additionalCards: '', totalCardCount: '',
        otherActions: '', needVisit: '', visitDate: '', visitNotes: '',
        bibleStudyStatus: '', studyStartDate: '', studyNotes: '', studyProgress: '',
        hth: '', hthSignupDate: '', outcome: '', outcomeDate: '', mentor: '',
        tryAgainDate: '', whyContact: '', whyFew: ''
      };
      for (const [key, defaultValue] of Object.entries(schema)) {
        if (typeof contact[key] !== 'string') {
          contact[key] = defaultValue;
        }
      }
    }
  }
  
  return localDataSchema.parse(parsed);
}

function respond(response: ServerResponse, status: number, body: string) {
  response.writeHead(status, { 'Content-Type': 'text/plain; charset=utf-8', 'Cache-Control': 'no-store' });
  response.end(body);
}

async function handleEmailRequest(request: IncomingMessage, response: ServerResponse) {
  if (request.method !== 'POST' || !request.headers.origin || request.headers['content-type'] !== 'application/json') {
    respond(response, 405, 'Unsupported request.');
    return;
  }

  let body = '';
  request.setEncoding('utf8');
  for await (const chunk of request) {
    body += chunk;
    if (Buffer.byteLength(body) > 50 * 1024) {
      respond(response, 413, 'Request is too large.');
      return;
    }
  }

  try {
    // Dynamic import to avoid bundling EmailService in browser
    const { EmailService } = await import('./src/lib/emailService.js');
    const payload = JSON.parse(body) as any;
    const { type, settings, to } = payload;

    if (!type || !settings || !to) {
      respond(response, 400, 'Missing required fields: type, settings, to.');
      return;
    }

    const emailService = new EmailService(settings);
    let result;

    if (type === 'test') {
      const { subject, body: emailBody } = payload;
      if (!subject || !emailBody) {
        respond(response, 400, 'Missing required fields for test email: subject, body.');
        return;
      }
      result = await emailService.send({ to, subject, body: emailBody });
    } else if (type === 'visit-assignment') {
      const { vars } = payload;
      if (!vars) {
        respond(response, 400, 'Missing required fields for visit-assignment: vars.');
        return;
      }
      result = await emailService.sendVisitAssignment(to, vars);
    } else if (type === 'followup-assignment') {
      const { vars } = payload;
      if (!vars) {
        respond(response, 400, 'Missing required fields for followup-assignment: vars.');
        return;
      }
      result = await emailService.sendFollowUpAssignment(to, vars);
    } else {
      respond(response, 400, 'Unknown email type.');
      return;
    }

    response.writeHead(200, { 'Content-Type': 'application/json', 'Cache-Control': 'no-store' });
    response.end(JSON.stringify(result));
  } catch (error) {
    console.error('Email request failed:', error);
    respond(response, 500, `Email error: ${error instanceof Error ? error.message : 'Unknown error'}`);
  }
}

async function handle(request: IncomingMessage, response: ServerResponse, dataPath: string) {
  const host = request.headers.host ?? '';
  if (!/^(localhost|127\.0\.0\.1)(:\d+)?$/i.test(host)
    || (request.headers.origin && request.headers.origin !== `http://${host}`)) {
    respond(response, 403, 'Only the local app may access this data.');
    return;
  }
  if (request.method === 'GET') {
    respond(response, 200, JSON.stringify(await readData(dataPath)));
    return;
  }
  if (request.method !== 'PUT' || !request.headers.origin || request.headers['content-type'] !== 'application/json') {
    respond(response, 405, 'Unsupported request.');
    return;
  }
  let body = '';
  request.setEncoding('utf8');
  for await (const chunk of request) {
    body += chunk;
    if (Buffer.byteLength(body) > maxBytes) {
      respond(response, 413, 'Data is too large.');
      return;
    }
  }
  const parsed = localDataSchema.safeParse(JSON.parse(body));
  if (!parsed.success) {
    respond(response, 400, 'Invalid local data.');
    return;
  }
  const data = parsed.data;
  const save = writes.then(async () => {
    await mkdir(dirname(dataPath), { recursive: true });
    const lockPath = `${dataPath}.lock`;
    let lock;
    try {
      lock = await open(lockPath, 'wx');
    } catch (error) {
      if ((error as NodeJS.ErrnoException).code === 'EEXIST') {
        respond(response, 409, 'Another local server is saving data, or a stale lock exists. Retry and check the server if it persists.');
        return;
      }
      throw error;
    }
    try {
      const current = await readData(dataPath);
      if (current.revision !== data.revision) {
        respond(response, 409, 'Data changed in another window. Refresh and retry.');
        return;
      }
      data.revision++;
      const temporary = `${dataPath}.${randomUUID()}.tmp`;
      try {
        await writeFile(temporary, `${JSON.stringify(data, null, 2)}\n`, { flag: 'wx' });
        await rename(temporary, dataPath);
      } finally {
        await rm(temporary, { force: true });
      }
      respond(response, 200, 'Saved.');
    } finally {
      await lock.close();
      await rm(lockPath, { force: true });
    }
  });
  writes = save.catch(() => undefined);
  await save;
}

export function localDataPlugin(dataPath = resolve(process.cwd(), 'data', 'outreach.json')): Plugin {
  let endpoint = '/api/data';
  let emailEndpoint = '/api/email';
  const middleware = (request: IncomingMessage, response: ServerResponse, next: () => void) => {
    const path = request.url?.split('?')[0];
    if (path === endpoint) {
      void handle(request, response, dataPath).catch((error: unknown) => {
        console.error('Local data request failed:', error);
        if (!response.headersSent) respond(response, 500, 'Local data could not be read or saved. Check the server output.');
        else response.end();
      });
    } else if (path === emailEndpoint) {
      void handleEmailRequest(request, response).catch((error: unknown) => {
        console.error('Email request failed:', error);
        if (!response.headersSent) respond(response, 500, 'Email could not be sent. Check the server output.');
        else response.end();
      });
    } else {
      next();
    }
  };
  return {
    name: 'local-data',
    configResolved(config) {
      endpoint = `${config.base}api/data`;
      emailEndpoint = `${config.base}api/email`;
    },
    configureServer(server) { server.middlewares.use(middleware); },
    configurePreviewServer(server) { server.middlewares.use(middleware); },
  };
}
