import { execFileSync } from 'node:child_process';
import { createHash, randomBytes, scryptSync, timingSafeEqual } from 'node:crypto';
import { existsSync, mkdirSync, readFileSync, renameSync, rmSync, writeFileSync } from 'node:fs';
import type { IncomingMessage, ServerResponse } from 'node:http';
import { dirname, join } from 'node:path';
import { createServer } from 'vite';
import type { Content } from '../src/content/portfolio.ts';
import { inspect } from './check.ts';

/**
 * `npm run admin`: the panel the owner changes the words of the site with, on the owner's own
 * laptop and nowhere else. It is the development server with this in front of it. None of it is
 * in a build, and it writes nothing but the content file and what is uploaded: no commit, no push.
 */
const CONTENT = 'src/content/portfolio.json';
/** Vite gives out no file whose name starts like this one, and git does not take it (`*.local`). */
const PASSWORD = '.env.admin.local';
const LOCAL = /^(localhost|127\.0\.0\.1):\d+$/;
/** The only files in `public/` that are written or taken away from here. */
const UPLOADED = /^\/(resume\.pdf|projects\/[a-z0-9-]+\.webp)$/;
const SHORTEST = 8; // letters in a password
const TRIES = 5;
const WAIT = 60_000; // ms, after that many wrong ones
const LARGEST = 15_000_000; // bytes in a request

class Refused extends Error {
  readonly status: number;
  constructor(status: number, message: string) {
    super(message);
    this.status = status;
  }
}

const scrambled = (password: string, salt: string): Buffer => scryptSync(password, salt, 64);
const markOf = (text: string): string => createHash('sha256').update(text).digest('hex');

async function received(req: IncomingMessage): Promise<Buffer> {
  const parts: Buffer[] = [];
  let size = 0;
  for await (const part of req) {
    size += part.length;
    if (size > LARGEST) throw new Refused(413, 'This file is too large. 15 MB is the most');
    parts.push(part);
  }
  return Buffer.concat(parts);
}

/** @param root the project. @param onDraft what is typed has changed, and so has what `draft` gives. */
export function desk(root: string, onDraft: () => void = () => {}) {
  const at = (path: string) => join(root, path);
  const read = () => readFileSync(at(CONTENT), 'utf8');
  const open = new Set<string>();
  let wrong = 0;
  let until = 0;
  /** What is typed and not saved, as it is, so that a reload of the panel loses nothing, and the file it was typed over. */
  let typed: { readonly content: unknown; readonly base: unknown } | null = null;
  /** The last of it that the site can show. */
  let draft: string | null = null;
  const files = new Map<string, Buffer>();

  const forget = () => {
    typed = null;
    draft = null;
    files.clear();
    onDraft();
  };

  /** What to type to have it online, if it is not. Without git there is nothing to say. */
  function online(): string[] {
    const git = (...args: string[]) => execFileSync('git', args, { cwd: root, encoding: 'utf8', timeout: 5000, stdio: ['ignore', 'pipe', 'ignore'] }).trim();
    try {
      const paths = ['--', CONTENT, 'public'];
      const commit = git('status', '--porcelain', ...paths) ? ['git add src/content/portfolio.json public', 'git commit -m "Update the portfolio"'] : [];
      const ahead = commit.length > 0 || git('log', '--oneline', 'origin/main..HEAD', ...paths);
      // `main` has a merge of its own after every pull request, and takes no push from whoever does not have that.
      return ahead ? [...commit, 'git pull --no-rebase --no-edit origin main', 'git push origin HEAD:main'] : [];
    } catch {
      return [];
    }
  }

  const state = () => {
    const file = read();
    const saved: unknown = JSON.parse(file);
    return { saved, content: typed?.content ?? saved, base: typed?.base ?? markOf(file), files: [...files.keys()], online: online() };
  };

  function enter(res: ServerResponse) {
    const token = randomBytes(32).toString('hex');
    open.add(token);
    wrong = 0;
    res.setHeader('Set-Cookie', `admin=${token}; Path=/admin; HttpOnly; SameSite=Strict`);
    return { open: true, ...state() };
  }

  function login(password: unknown, res: ServerResponse) {
    if (Date.now() < until) throw new Refused(429, `Too many wrong tries. Wait ${Math.ceil((until - Date.now()) / 1000)} seconds`);
    const [salt, hash] = readFileSync(at(PASSWORD), 'utf8').trim().replace('ADMIN=', '').split(':');
    const good = Buffer.from(hash ?? '', 'hex');
    if (typeof password === 'string' && good.length === 64 && timingSafeEqual(scrambled(password, salt), good)) return enter(res);
    if (++wrong >= TRIES) {
      wrong = 0;
      until = Date.now() + WAIT;
    }
    throw new Refused(401, 'Wrong password');
  }

  function choose(password: unknown, res: ServerResponse) {
    if (existsSync(at(PASSWORD))) throw new Refused(409, 'There is a password already. Reload this page');
    if (typeof password !== 'string' || password.length < SHORTEST) throw new Refused(400, `Use at least ${SHORTEST} letters`);
    const salt = randomBytes(16).toString('hex');
    writeFileSync(at(PASSWORD), `ADMIN=${salt}:${scrambled(password, salt).toString('hex')}\n`, { mode: 0o600 });
    return enter(res);
  }

  /** Kept here until it is saved. A picture gets a name of its own each time, so no browser shows the old one. */
  function upload(bytes: Buffer, name: string) {
    const pdf = bytes.subarray(0, 5).toString('latin1') === '%PDF-';
    const webp = bytes.subarray(0, 4).toString('latin1') === 'RIFF' && bytes.subarray(8, 12).toString('latin1') === 'WEBP';
    if (!pdf && !webp) throw new Refused(415, 'This is not a picture or a PDF');
    const slug = name.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 40) || 'project';
    const url = pdf ? '/resume.pdf' : `/projects/${slug}-${randomBytes(3).toString('hex')}.webp`;
    files.set(url, bytes);
    return { url };
  }

  function save({ content: sent, base }: { content?: unknown; base?: unknown }) {
    const file = read();
    if (markOf(file) !== base) throw new Refused(409, 'The content file was changed by something else since you opened it. Copy what you typed somewhere, press discard, and type it again');
    const { content, problems } = inspect(sent);
    const stop = problems.find((p) => p.stop);
    if (!content || stop) throw new Refused(400, stop?.text ?? 'This cannot be saved');
    const used = (c: Pick<Content, 'profile' | 'projects' | 'own'>) => [c.profile.cv, ...[...c.projects, ...(c.own ?? []).flatMap((s) => s.entries)].map((p) => p.image)].filter((url) => UPLOADED.test(url));
    const wanted = new Set(used(content));
    for (const url of wanted) if (!files.has(url) && !existsSync(at(`public${url}`))) throw new Refused(400, `The file ${url} is gone. Choose it again`);
    for (const url of wanted) {
      const bytes = files.get(url);
      if (!bytes) continue;
      mkdirSync(dirname(at(`public${url}`)), { recursive: true });
      writeFileSync(at(`public${url}`), bytes);
    }
    // Beside it and then over it: whatever happens in between, there is a whole file.
    writeFileSync(at(`${CONTENT}.tmp`), `${JSON.stringify(content, null, 2)}\n`);
    renameSync(at(`${CONTENT}.tmp`), at(CONTENT));
    for (const url of used(JSON.parse(file))) if (!wanted.has(url)) rmSync(at(`public${url}`), { force: true });
    forget();
    return state();
  }

  async function answer(req: IncomingMessage, res: ServerResponse): Promise<object> {
    const { pathname, searchParams } = new URL(req.url ?? '', 'http://localhost');
    const what = pathname.slice('/admin/api/'.length);
    // Any page that is open in the same browser can send things to this port. It cannot lie about where it is from.
    const { host = '', origin } = req.headers;
    if (req.method !== 'POST' || !LOCAL.test(host) || origin !== `http://${host}`) throw new Refused(403, 'Not from here');
    const body = await received(req);
    const token = /(?:^|; )admin=([0-9a-f]+)/.exec(req.headers.cookie ?? '')?.[1] ?? '';
    const inside = open.has(token);
    if (what === 'file' && inside) return upload(body, searchParams.get('name') ?? '');

    let sent: Record<string, unknown>;
    try {
      sent = JSON.parse(body.toString() || '{}');
    } catch {
      throw new Refused(400, 'This cannot be read');
    }
    if (what === 'state' && !inside) return { open: false, first: !existsSync(at(PASSWORD)) };
    if (what === 'choose') return choose(sent.password, res);
    if (what === 'login') return login(sent.password, res);
    if (!inside) throw new Refused(401, 'Locked');
    switch (what) {
      case 'state':
        return { open: true, ...state() };
      case 'draft': {
        const { content, problems } = inspect(sent.content);
        const isSaved = files.size === 0 && JSON.stringify(content) === JSON.stringify(JSON.parse(read()));
        typed = isSaved ? null : { content: sent.content, base: sent.base };
        const shown = content !== null && !problems.some((p) => p.stop);
        if (shown) {
          draft = isSaved ? null : JSON.stringify(content);
          onDraft();
        }
        return { shown };
      }
      case 'save':
        return save(sent);
      case 'discard':
        forget();
        return state();
      case 'lock':
        open.delete(token);
        return {};
      default:
        throw new Refused(404, 'There is no such thing');
    }
  }

  function handle(req: IncomingMessage, res: ServerResponse, next: () => void): void {
    const path = req.url?.split('?')[0] ?? '';
    const file = files.get(path);
    if (path === '/admin') {
      res.writeHead(302, { Location: '/admin/' }).end();
    } else if (file) {
      res.writeHead(200, { 'Content-Type': path.endsWith('.pdf') ? 'application/pdf' : 'image/webp', 'Cache-Control': 'no-store' }).end(file);
    } else if (path.startsWith('/admin/api/')) {
      const reply = (status: number, value: object) => {
        res.writeHead(status, { 'Content-Type': 'application/json', 'Cache-Control': 'no-store' }).end(JSON.stringify(value));
      };
      answer(req, res).then(
        (value) => reply(200, value),
        (error: unknown) => {
          if (!(error instanceof Refused)) console.error(error);
          reply(error instanceof Refused ? error.status : 500, { error: error instanceof Error ? error.message : 'Something went wrong' });
        },
      );
    } else {
      next();
    }
  }

  return { handle, draft: () => draft };
}

if (import.meta.main) {
  const root = dirname(import.meta.dirname);
  const forgetModule = () => {
    const graph = server.environments.client.moduleGraph;
    for (const module of graph.getModulesByFile(join(root, CONTENT).replaceAll('\\', '/')) ?? []) graph.invalidateModule(module);
  };
  const panel = desk(root, forgetModule);
  const server = await createServer({
    root,
    plugins: [
      {
        name: 'panel',
        enforce: 'pre',
        // The site beside the panel says what is typed, and not what is in the file.
        load: (id) => (id.endsWith(`/${CONTENT}`) ? panel.draft() : null),
        configResolved({ plugins }) {
          const { api } = plugins.find((p) => p.name === 'words')!;
          const file = api.read;
          api.read = () => panel.draft() ?? file();
        },
        configureServer: ({ middlewares }) => void middlewares.use(panel.handle),
        // Vite's own script loads a page again when the server comes back after a stop. The panel has words in it that would be gone.
        transformIndexHtml: (html, { path }) => (path.startsWith('/admin/') ? html.replace(/<script[^>]*\/@vite\/client[^>]*><\/script>/, '') : html),
      },
    ],
    // The panel loads the site again when that is ready to be shown.
    server: { host: '127.0.0.1', port: 5180, open: '/admin/', cors: false, hmr: false },
  });
  await server.listen();
  console.log(`\n  The panel: ${server.resolvedUrls?.local[0]}admin/\n\n  It opens in your browser. Leave this window open for as long as you use it, and press Ctrl+C when done.\n`);
}
