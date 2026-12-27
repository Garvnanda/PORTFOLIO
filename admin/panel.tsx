import { StrictMode, useEffect, useLayoutEffect, useMemo, useRef, useState, type FormEvent } from 'react';
import { createRoot } from 'react-dom/client';
import { flushSync } from 'react-dom';
import { idOf, type Content } from '../src/content/portfolio';
import { inspect, PARTS, type Part } from './check';
import { boardRow, FileField, ID, List, LISTS, marked, Several, Text, Words, type Item, type ListPart } from './List';

/** The panel: `server.ts` says what it is for. The words are here until they are saved, and the server has a copy. */

class Trouble extends Error {
  readonly status: number;
  constructor(status: number, message: string) {
    super(message);
    this.status = status;
  }
}

async function ask<T>(what: string, body: unknown = {}): Promise<T> {
  let reply: Response;
  try {
    reply = await fetch(`/admin/api/${what}`, { method: 'POST', body: body instanceof Blob ? body : JSON.stringify(body) });
  } catch {
    throw new Trouble(0, 'The panel has been stopped. Run npm run admin again. What you typed is still here');
  }
  const said: unknown = await reply.json().catch(() => null);
  if (said === null) throw new Trouble(0, 'Start this with npm run admin');
  if (!reply.ok) throw new Trouble(reply.status, (said as { error: string }).error);
  return said as T;
}

interface Kept {
  readonly saved: unknown;
  readonly content: Content;
  readonly base: string;
  readonly files: readonly string[];
  readonly online: readonly string[];
}
type State = ({ readonly open: true } & Kept) | { readonly open: false; readonly first: boolean };

const NAMES: Readonly<Record<Part, string>> = {
  about: 'about', education: 'education', experience: 'experience', projects: 'projects', awards: 'achievements', skills: 'skills', contact: 'contact', own: 'own sections', google: 'google',
};
const SAID: Readonly<Record<Part, string>> = {
  about: 'Who you are. Shown on the start screen, at the first helipad and at the top of the plain page.',
  education: 'What you studied. At the second helipad.',
  experience: 'Where you worked. At the second helipad, under Education.',
  projects: 'At the third helipad, in this order.',
  awards: 'At the fourth helipad, in this order.',
  skills: 'At the first helipad, under About.',
  contact: 'At the fourth helipad, and at the top of the plain page.',
  own: 'Sections you add yourself, laid out like Education. After all the others, in this order.',
  google: 'What Google shows, and what LinkedIn or WhatsApp show under a link to the site.',
};
/** Google cuts what is longer than about this. */
const TITLE_FITS = 60;
const DESCRIPTION_FITS = 160;

const isList = (part: Part): part is ListPart => part in LISTS;
const same = (content: unknown): string => JSON.stringify(inspect(content).content);
const withIds = (c: Content): Content => ({
  ...c, education: c.education.map(marked), experience: c.experience.map(marked), projects: c.projects.map(marked), awards: c.awards.map(marked), skills: c.skills.map(marked), contact: c.contact.map(marked), own: (c.own ?? []).map((s) => marked({ ...s, entries: s.entries.map(marked) })),
});
const itemsOf = (c: Content, part: ListPart) => (c[part] ?? []) as unknown as readonly Item[];

function App() {
  const [state, setState] = useState<State | null>(null);
  const [trouble, setTrouble] = useState('');
  /** The words stay here behind the password: the server may have been started again, and have forgotten them. */
  const [shut, setShut] = useState(false);
  const [visit, setVisit] = useState(0);
  useEffect(() => {
    ask<State>('state').then(setState, (e: Error) => setTrouble(e.message));
  }, []);
  if (!state) return trouble ? <main className="login"><p role="alert">{trouble}</p></main> : null;
  const entered = (next: State) => {
    // What was typed before is newer than what the server has.
    if (!state.open) setState(next);
    setShut(false);
    setVisit((n) => n + 1);
  };
  return (
    <>
      {state.open && <div hidden={shut}><Desk start={state} visit={visit} onShut={() => setShut(true)} /></div>}
      {(!state.open || shut) && <Login first={!state.open && state.first} onOpen={entered} />}
    </>
  );
}

function Login({ first, onOpen }: { first: boolean; onOpen: (state: State) => void }) {
  const [password, setPassword] = useState('');
  const [again, setAgain] = useState('');
  const [said, setSaid] = useState('');
  const submit = (e: FormEvent) => {
    e.preventDefault();
    if (first && password !== again) return setSaid('These two are not the same');
    ask<State>(first ? 'choose' : 'login', { password }).then(onOpen, (error: Error) => {
      setSaid(error.message);
      setPassword('');
      setAgain('');
    });
  };
  return (
    <main className="login">
      <form onSubmit={submit}>
        <h1>portfolio admin</h1>
        <p>{first ? 'Choose a password for this panel. Only a scrambled copy of it is kept, on this laptop.' : 'Only on this laptop.'}</p>
        <label>
          password:
          <input type="password" autoFocus autoComplete={first ? 'new-password' : 'current-password'} value={password} onChange={(e) => setPassword(e.target.value)} />
        </label>
        {first && (
          <label>
            again:
            <input type="password" autoComplete="new-password" value={again} onChange={(e) => setAgain(e.target.value)} />
          </label>
        )}
        <p className="login__said" role="alert">{said}</p>
        <button type="submit" className="act act--go">{first ? 'set password' : 'open'}</button>
        {!first && <p className="help">Forgot it? Delete the file .env.admin.local in the project folder and open this page again. Your content is not touched.</p>}
      </form>
    </main>
  );
}

function Desk({ start, visit, onShut }: { start: Kept; visit: number; onShut: () => void }) {
  const [kept, setKept] = useState(start);
  const [c, setC] = useState(() => withIds(start.content));
  const [part, setPart] = useState<Part>(() => PARTS.find((p) => `#${p}` === location.hash) ?? 'about');
  const [open, setOpen] = useState<number | null>(null);
  const [version, setVersion] = useState(0);
  const [said, setSaid] = useState<{ text: string; bad?: boolean } | null>(null);
  const [more, setMore] = useState<'problems' | 'online' | 'discard' | null>(null);
  const [preview, setPreview] = useState(true);

  const { problems } = useMemo(() => inspect(c), [c]);
  const stop = problems.some((p) => p.stop);
  const now = useMemo(() => JSON.stringify(c), [c]);
  const before = useMemo(() => same(kept.saved), [kept]);
  const changed = kept.files.length > 0 || same(c) !== before;
  const latest = useRef(c);
  useLayoutEffect(() => {
    latest.current = c;
  }, [c]);

  const failed = (error: unknown) => {
    if (error instanceof Trouble && error.status === 401) onShut();
    else setSaid({ text: error instanceof Error ? error.message : 'That did not work', bad: true });
  };

  // A little after the last key, the site beside it is told.
  const sent = useRef(`${visit}${now}`);
  useEffect(() => {
    if (sent.current === `${visit}${now}`) return;
    const timer = setTimeout(() => {
      sent.current = `${visit}${now}`;
      ask<{ shown: boolean }>('draft', { content: latest.current, base: kept.base }).then(({ shown }) => {
        if (shown) setVersion((n) => n + 1);
        setSaid((was) => (was?.bad ? null : was));
      }, failed);
    }, 450);
    return () => clearTimeout(timer);
    // oxlint-disable-next-line react/exhaustive-deps
  }, [now, visit]);

  const leaving = useRef(false);
  useEffect(() => {
    const hold = (e: BeforeUnloadEvent) => {
      if (changed && !leaving.current) e.preventDefault();
    };
    addEventListener('beforeunload', hold);
    return () => removeEventListener('beforeunload', hold);
  }, [changed]);

  const discard = async () => {
    try {
      const next = await ask<Kept>('discard');
      setKept(next);
      setC(withIds(next.content));
      setOpen(null);
      setVersion((n) => n + 1);
      setMore(null);
      setSaid({ text: 'back to what was saved' });
    } catch (error) {
      failed(error);
    }
  };

  async function save() {
    // A name that has just been changed is passed on when its field is left. Then on with the typing.
    const field = document.activeElement as HTMLElement | null;
    flushSync(() => field?.blur());
    field?.focus({ preventScroll: true });
    if (inspect(latest.current).problems.some((p) => p.stop)) return setMore('problems');
    try {
      const next = await ask<Kept>('save', { content: latest.current, base: kept.base });
      setKept(next);
      setSaid({ text: 'saved on this laptop' });
      setMore(next.online.length ? 'online' : null);
    } catch (error) {
      failed(error);
    }
  }
  const saver = useRef(save);
  useLayoutEffect(() => {
    saver.current = save;
  });
  useEffect(() => {
    const key = (e: KeyboardEvent) => {
      if (!(e.ctrlKey || e.metaKey) || e.key.toLowerCase() !== 's') return;
      e.preventDefault();
      void saver.current();
    };
    addEventListener('keydown', key);
    return () => removeEventListener('keydown', key);
  }, []);

  const lock = async () => {
    try {
      await ask('draft', { content: latest.current, base: kept.base });
      await ask('lock');
      leaving.current = true;
      location.reload();
    } catch (error) {
      failed(error);
    }
  };

  const upload = async (file: Blob, name: string) => {
    try {
      const { url } = await ask<{ url: string }>(`file?name=${encodeURIComponent(name)}`, file);
      setKept((k) => ({ ...k, files: [...new Set([...k.files, url])] }));
      setVersion((n) => n + 1);
      return url;
    } catch (error) {
      if (error instanceof Trouble && error.status === 401) onShut();
      throw error;
    }
  };

  const go = (to: Part) => {
    setPart(to);
    setOpen(null);
    setMore(null);
    history.replaceState(null, '', `#${to}`);
  };
  const profile = (to: Partial<Content['profile']>) => setC((all) => ({ ...all, profile: { ...all.profile, ...to } }));
  const site = (to: Partial<Content['site']>) => setC((all) => ({ ...all, site: { ...all.site, ...to } }));
  const rename = (what: 'project' | 'skill', from: string, to: string) =>
    setC((all) => what === 'project'
      ? { ...all, awards: all.awards.map((a) => (a.project === from ? { ...a, project: to } : a)) }
      : { ...all, projects: all.projects.map((p) => (p.skills.includes(from) ? { ...p, skills: p.skills.map((s) => (s === from ? to : s)) } : p)) });

  const nth = itemAt(c, part, open);
  const openName = isList(part) && nth >= 0 ? String(itemsOf(c, part)[nth][LISTS[part].name]).toLowerCase().replaceAll(' ', '-') : '';
  const badge = (p: Part) => (problems.some((x) => x.part === p && x.stop) ? 'stop' : problems.some((x) => x.part === p) ? 'note' : undefined);

  return (
    <div className="desk" data-preview={preview}>
      <header className="top">
        <h1>
          <span>{c.profile.name.split(' ')[0].toLowerCase() || 'you'}@portfolio</span>:~/{NAMES[part]}{openName && `/${openName}`}<span>$</span>
        </h1>
        <button type="button" className="act" onClick={() => setPreview(!preview)}>{preview ? 'hide preview' : 'show preview'}</button>
        <button type="button" className="act" onClick={() => void lock()}>lock</button>
      </header>

      <nav className="parts" aria-label="Parts of the site">
        {PARTS.map((p) => (
          <button key={p} type="button" aria-current={p === part} data-badge={badge(p)} onClick={() => go(p)}>
            {NAMES[p]}
            {isList(p) && <span>{itemsOf(c, p).length}</span>}
          </button>
        ))}
      </nav>

      <main className="form" key={part}>
        <p className="form__what">{SAID[part]}</p>
        {part === 'about' && (
          <>
            <Text label="name" value={c.profile.name} onChange={(name) => profile({ name })} />
            <Text label="in a few words" value={c.profile.role} onChange={(role) => profile({ role })} help="Under your name on the start screen" />
            <Text label="short" long value={c.profile.summary} onChange={(summary) => profile({ summary })} help="One or two sentences, shown first everywhere" />
            <Several between={'\n\n'} label="longer" value={c.profile.about} onChange={(about) => profile({ about })} help="An empty line starts a new paragraph" />
          </>
        )}
        {isList(part) && (
          <List kind={LISTS[part]} items={itemsOf(c, part)} content={c} board={(item) => boardRow(part, c, item)} open={open} onOpen={setOpen} onRename={rename} upload={upload} onChange={(to) => setC((all) => ({ ...all, [part]: to(itemsOf(all, part)) }))}>
            {part === 'skills' && (
              <Words label="start screen" value={c.band} onChange={(band) => setC((all) => ({ ...all, band }))} help="The words that go by behind the helicopter. Short ones of much the same length look best" />
            )}
            {part === 'contact' && (
              <>
                <Text label="phone" value={c.phone} onChange={(phone) => setC((all) => ({ ...all, phone }))} help="Folded away under the others. Empty, it is not on the site" />
                <FileField label="CV" value={c.profile.cv} accept="application/pdf" name="cv" upload={upload} onChange={(cv) => profile({ cv })} help="A PDF. A new one takes the place of the old one, under the same address. Everybody can open it" />
              </>
            )}
          </List>
        )}
        {part === 'google' && (
          <>
            <Text label="title" value={c.site.title} onChange={(title) => site({ title })} help={fits(c.site.title, TITLE_FITS)} />
            <Text label="description" long value={c.site.description} onChange={(description) => site({ description })} help={fits(c.site.description, DESCRIPTION_FITS)} />
            <Text label="when shared" long value={c.site.share} onChange={(share) => site({ share })} help="The line under the title in a chat or a post" />
          </>
        )}
      </main>

      {preview && <Preview version={version} at={part === 'google' || part === 'contact' ? '' : anchor(c, part, nth)} />}

      <footer className="bottom">
        {more === 'problems' && problems.length > 0 && (
          <ul className="more">
            {problems.map((p, i) => (
              <li key={i} data-stop={p.stop}>
                <button type="button" onClick={() => go(p.part)}><b>{NAMES[p.part]}</b> {p.text}</button>
              </li>
            ))}
          </ul>
        )}
        {more === 'online' && kept.online.length > 0 && (
          <div className="more">
            <p>Saved here, but not on your site yet. Type these in a terminal in the project folder. Vercel then takes about a minute.</p>
            <pre>{kept.online.join('\n')}</pre>
            <button type="button" className="act act--go" onClick={() => navigator.clipboard.writeText(`${kept.online.join('\n')}\n`).then(() => setSaid({ text: 'copied' }), failed)}>copy</button>
          </div>
        )}
        <div className="bar">
          <span className="bar__state" data-changed={changed}>{changed ? 'not saved' : 'saved'}</span>
          {problems.length > 0 && (
            <button type="button" className="act" data-stop={stop} aria-expanded={more === 'problems'} onClick={() => setMore(more === 'problems' ? null : 'problems')}>
              {stop ? 'fix this first' : `${problems.length} to look at`}
            </button>
          )}
          {kept.online.length > 0 && !changed && <button type="button" className="act" aria-expanded={more === 'online'} onClick={() => setMore(more === 'online' ? null : 'online')}>put it online</button>}
          <span className="bar__said" role="status" data-bad={said?.bad}>{said?.text}</span>
          {changed && (more === 'discard' ? (
            <span className="acts" role="group" aria-label="Throw away every change?">
              throw away every change?
              <button type="button" className="act act--no" onClick={() => void discard()}>yes</button>
              <button type="button" className="act" autoFocus onClick={() => setMore(null)}>no</button>
            </span>
          ) : <button type="button" className="act" onClick={() => setMore('discard')}>discard</button>)}
          <button type="button" className="act act--go" disabled={!changed || stop} onClick={() => void save()}>save <kbd>ctrl s</kbd></button>
        </div>
      </footer>
    </div>
  );
}

const fits = (text: string, most: number): string => `${text.length} letters. Google shows about ${most}${text.length > most ? ', and cuts the rest' : ''}`;
const itemAt = (c: Content, part: Part, open: number | null): number => (isList(part) && open !== null ? itemsOf(c, part).findIndex((v) => v[ID] === open) : -1);

/** Where on the plain page it is. */
function anchor(c: Content, part: Part, nth: number): string {
  if (part === 'own') return idOf([c.own?.[nth], ...(c.own ?? [])].find((s) => s && !s.hidden)?.name ?? '');
  if (nth < 0 || (part !== 'projects' && part !== 'awards') || c[part][nth].hidden) return part;
  return `${part === 'projects' ? 'project' : 'award'}-${c[part].slice(0, nth).filter((v) => !v.hidden).length + 1}`;
}

// --- The site beside it -------------------------------------------------------

const LAPTOP = 1280; // px
const PHONE = 390; // px

/**
 * The real pages, with what is typed on them. The plain page is loaded again behind the one that is
 * seen, and takes its place when it is there, at the height the other one was at. The city takes too
 * long for that and is loaded again by hand.
 */
function Preview({ version, at }: { version: number; at: string }) {
  const [what, setWhat] = useState<'page' | 'city'>('page');
  const [wide, setWide] = useState(LAPTOP);
  const [box, setBox] = useState({ w: 0, h: 0 });
  const [front, setFront] = useState(0);
  const [cityOf, setCityOf] = useState(version);
  const room = useRef<HTMLDivElement>(null);
  const frames = [useRef<HTMLIFrameElement>(null), useRef<HTMLIFrameElement>(null)];
  /** `moved`: something else is being worked on than when this was loaded, so that is what to go to. */
  const shown = useRef({ front: 0, at, moved: true });

  useEffect(() => {
    const watch = new ResizeObserver(([e]) => setBox({ w: e.contentRect.width, h: e.contentRect.height }));
    watch.observe(room.current!);
    return () => watch.disconnect();
  }, []);

  const find = (window: Window | null | undefined, id: string) => (id ? window?.document.getElementById(id) : window?.document.body);

  useEffect(() => {
    if (what !== 'page') return;
    const now = frames[shown.current.front].current;
    const isThere = !!now?.contentWindow?.document.querySelector('.plate');
    const next = isThere ? 1 - shown.current.front : shown.current.front;
    const frame = frames[next].current;
    if (!frame) return;
    frame.src = `/portfolio?${version}`;
    let tries = 0;
    const timer = setInterval(() => {
      const there = frame.contentWindow?.document.querySelector('.plate') && frame.contentWindow.location.search === `?${version}`;
      if (!there && ++tries < 200) return;
      clearInterval(timer);
      if (!there) return;
      const page = frame.contentWindow!;
      // The titles come in letter by letter, which is for visitors and not for every word typed here.
      page.document.head.append(Object.assign(page.document.createElement('style'), { textContent: '.word path { animation: none !important; }' }));
      if (shown.current.moved) find(page, shown.current.at)?.scrollIntoView();
      else page.scrollTo(0, now!.contentWindow!.scrollY);
      shown.current.front = next;
      shown.current.moved = false;
      setFront(next);
    }, 50);
    return () => clearInterval(timer);
    // oxlint-disable-next-line react/exhaustive-deps
  }, [version, what]);

  useEffect(() => {
    shown.current.at = at;
    shown.current.moved = true;
    find(frames[shown.current.front].current?.contentWindow, at)?.scrollIntoView({ behavior: 'smooth' });
    // oxlint-disable-next-line react/exhaustive-deps
  }, [at]);

  const by = Math.min(1, box.w / wide || 1);
  const size = { width: wide, height: box.h / by, transform: `translateX(${Math.max((box.w - wide * by) / 2, 0)}px) scale(${by})` };
  return (
    <section className="preview" aria-label="Preview">
      <div className="preview__bar">
        <span role="group" aria-label="What to show">
          <button type="button" className="act" aria-pressed={what === 'page'} onClick={() => setWhat('page')}>page</button>
          <button type="button" className="act" aria-pressed={what === 'city'} onClick={() => (setCityOf(version), setWhat('city'))}>city</button>
        </span>
        <span role="group" aria-label="How wide">
          <button type="button" className="act" aria-pressed={wide === LAPTOP} onClick={() => setWide(LAPTOP)}>laptop</button>
          <button type="button" className="act" aria-pressed={wide === PHONE} onClick={() => setWide(PHONE)}>phone</button>
        </span>
        {what === 'city' && cityOf !== version && <button type="button" className="act act--go" onClick={() => setCityOf(version)}>load the city again</button>}
        <a className="act" href={what === 'city' ? '/' : '/portfolio'} target="_blank" rel="noreferrer">own tab</a>
      </div>
      <div className="preview__room" ref={room}>
        {what === 'page'
          ? frames.map((ref, i) => <iframe key={i} ref={ref} title={i === front ? 'The plain page' : 'The plain page, being loaded'} style={size} data-front={i === front} inert={i !== front} />)
          : <iframe key={`city ${cityOf}`} title="The city" src="/" style={size} data-front />}
      </div>
    </section>
  );
}

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App />
  </StrictMode>,
);
