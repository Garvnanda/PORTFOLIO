import { useId, useRef, useState, type ReactNode } from 'react';
import { flushSync } from 'react-dom';
import { PLACES, type Award, type Content, type Own, type OwnPost, type Post, type Project } from '../src/content/portfolio';
import { awardRow, COLUMNS, ends, ownRow, ROWS } from '../src/scene/board';
import { quietest } from './check';

/**
 * One kind of form for everything on the site there can be more of: a row for each, and under the
 * open one its fields. What the fields of each kind are is in `LISTS`.
 */

/** Which one it is, wherever it has been moved to. A symbol goes along with `...` and never into the file. */
export const ID = Symbol('id');
let ids = 0;
export type Item = { readonly [ID]?: number; readonly hidden?: boolean; readonly [key: string]: unknown };
export const marked = <T extends object>(value: T): T => ({ ...value, [ID]: ++ids });

export type ListPart = 'education' | 'experience' | 'projects' | 'awards' | 'skills' | 'contact' | 'own';

interface Field {
  readonly key: string;
  readonly label: string;
  readonly kind?: 'text' | 'long' | 'paragraphs' | 'lines' | 'links' | 'skills' | 'project' | 'picture' | 'where' | 'entries';
  readonly help?: string;
  readonly choices?: readonly string[];
}
export interface Kind {
  readonly one: string;
  readonly blank: object;
  /** Where a new one goes: what has a date has the newest first. */
  readonly first: boolean;
  readonly name: string;
  readonly side: (item: Item) => string;
  readonly fields: readonly Field[];
}

const POST = (one: string): Kind => ({
  one,
  blank: { what: '', where: '', when: '', body: [] } satisfies Post,
  first: true,
  name: 'what',
  side: (v) => String(v.when),
  fields: [
    { key: 'what', label: 'what' },
    { key: 'where', label: 'where' },
    { key: 'when', label: 'when', help: 'As it should be read, like Jun \u2013 Jul 2026' },
    { key: 'body', label: 'text', kind: 'paragraphs' },
  ],
});

/** What is in a section of the owner's own: the same as a study, with a picture and links. */
const ENTRY: Kind = {
  ...POST('entry'),
  blank: { what: '', where: '', when: '', body: [], image: '', links: [] } satisfies OwnPost,
  fields: [
    { key: 'what', label: 'what' },
    { key: 'where', label: 'where', help: 'Only if it has a place' },
    { key: 'when', label: 'when', help: 'Only if it has a date' },
    { key: 'body', label: 'text', kind: 'paragraphs' },
    { key: 'links', label: 'links', kind: 'links', help: 'Without an address it is shown as plain text' },
    { key: 'image', label: 'picture', kind: 'picture' },
  ],
};

export const LISTS: Readonly<Record<ListPart, Kind>> = {
  education: POST('study'),
  experience: POST('job'),
  projects: {
    one: 'project',
    blank: { name: '', year: '', summary: '', role: '', body: [], skills: [], links: [], image: '' } satisfies Project,
    first: true,
    name: 'name',
    side: (v) => String(v.year),
    fields: [
      { key: 'name', label: 'name' },
      { key: 'year', label: 'when', help: 'As it should be read, like Oct \u2013 Nov 2026' },
      { key: 'summary', label: 'in one line', kind: 'long', help: 'For somebody who will read nothing else' },
      { key: 'role', label: 'your part', help: 'Only if you did not do all of it' },
      { key: 'body', label: 'text', kind: 'paragraphs' },
      { key: 'skills', label: 'skills', kind: 'skills', help: 'Pick from your Skills, so that a skill finds its projects' },
      { key: 'links', label: 'links', kind: 'links', help: 'Without an address it is shown as plain text' },
      { key: 'image', label: 'picture', kind: 'picture' },
    ],
  },
  awards: {
    one: 'achievement',
    blank: { what: 'Winner', event: '', by: '', note: '', when: '', project: '' } satisfies Award,
    first: true,
    name: 'event',
    side: (v) => String(v.what),
    fields: [
      { key: 'event', label: 'event' },
      { key: 'what', label: 'place', choices: ['Winner', '1st Runner-Up', '2nd Runner-Up', 'Finalist'], help: 'Winner is counted as a hackathon win, and is the yellow row on the board' },
      { key: 'by', label: 'held by' },
      { key: 'when', label: 'when' },
      { key: 'note', label: 'note', help: 'Something short, like 4,000+ registrations' },
      { key: 'project', label: 'project', kind: 'project' },
    ],
  },
  skills: {
    one: 'group',
    blank: { name: '', skills: [] },
    first: false,
    name: 'name',
    side: (v) => `${(v.skills as string[]).filter(Boolean).length} skills`,
    fields: [
      { key: 'name', label: 'name' },
      { key: 'skills', label: 'skills', kind: 'lines', help: 'One on each line. The cockpit screen shows the first five. If you spell one differently, your projects follow' },
    ],
  },
  contact: {
    one: 'contact',
    blank: { label: '', value: '', href: '' },
    first: false,
    name: 'label',
    side: (v) => String(v.value),
    fields: [
      { key: 'label', label: 'name', help: 'Like EMAIL, GITHUB, LINKEDIN or LEETCODE' },
      { key: 'value', label: 'shown as' },
      { key: 'href', label: 'goes to', help: 'Starts with https:// or mailto:' },
    ],
  },
  own: {
    one: 'section',
    blank: { name: '', pad: null, entries: [] } satisfies Own,
    first: false,
    name: 'name',
    side: (v) => `${(v.entries as Item[]).length} in it, ${v.pad === null ? 'page only' : 'page and city'}`,
    fields: [
      { key: 'name', label: 'name', help: 'Its title, like Volunteering' },
      { key: 'pad', label: 'shown', kind: 'where' },
      { key: 'entries', label: 'in it', kind: 'entries' },
    ],
  },
};

const inUse = (all: readonly Item[]) => all.filter((v) => !v.hidden);

/** The row it gets on the board in the city, exactly as it is there, or why there is none. */
export function boardRow(part: ListPart, c: Content, item: Item): { text: string; whole: boolean } | null {
  if (item.hidden || part === 'skills' || part === 'contact') return null;
  if (part === 'own') {
    const { name, pad, entries } = item as unknown as Own;
    const { text } = ownRow({ name, entries: entries.filter((e) => !e.hidden) }, null);
    return pad === null ? null : { text, whole: !text.includes('..') };
  }
  const nth = inUse(c[part] as unknown as readonly Item[]).indexOf(item);
  const [row, before, all] =
    part === 'projects' ? [ends(`${nth + 1} ${item.name}`, String(item.year), null), 0, inUse(c.projects as unknown as readonly Item[]).length]
    : part === 'awards' ? [ends(...awardRow(item as unknown as Award), null), 0, 0]
    : [ends(String(item.what), String(item.when), null), part === 'experience' ? inUse(c.education as unknown as readonly Item[]).length : 0, inUse([...c.education, ...c.experience] as unknown as readonly Item[]).length];
  const pad = part === 'projects' ? 2 : part === 'awards' ? 3 : 1;
  const rows = ROWS - (c.own ?? []).filter((s) => !s.hidden && s.pad === pad).length;
  const room = all > rows ? rows - 1 : rows;
  return before + nth < room ? { text: row.text, whole: !row.text.includes('..') } : { text: '', whole: false };
}

function Board({ row }: { row: { text: string; whole: boolean } }) {
  return (
    <div className="field">
      <span className="field__label">on the board</span>
      <div>
        {row.text && (
          <p className="flaps" aria-label={row.text}>
            {Array.from({ length: COLUMNS }, (_, i) => (
              <i key={i}>{row.text[i] ?? ' '}</i>
            ))}
          </p>
        )}
        {!row.whole && <p className="help help--mind">{row.text ? 'Too long for the board, so it is cut there. The page has all of it' : 'No room for it on the board, which has six rows. The page has it'}</p>}
      </div>
    </div>
  );
}

// --- Fields ---------------------------------------------------------------

/** One of a few. */
export function Choice<T extends string>({ label, value, options, onChange, help }: { label: string; value: T; options: Readonly<Record<T, string>>; onChange: (to: T) => void; help?: string }) {
  return (
    <div className="field">
      <span className="field__label">{label}</span>
      <div>
        <div className="either" role="group" aria-label={label}>
          {(Object.keys(options) as T[]).map((key) => (
            <button key={key} type="button" className="act" aria-pressed={key === value} onClick={() => key !== value && onChange(key)}>{options[key]}</button>
          ))}
        </div>
        {help && <p className="help" role="status">{help}</p>}
      </div>
    </div>
  );
}

/** Back to what the site was built with. */
export const Undo = ({ of, onClick }: { of: string; onClick: () => void }) => <button type="button" className="act undo" aria-label={`${of}: as it was`} onClick={onClick}>as it was</button>;

export function Text({ label, value, onChange, onDone, help, long, choices, focus, onUndo }: {
  label: string;
  value: string;
  onChange: (to: string) => void;
  /** It has been left, and says something else than when it was entered. */
  onDone?: (from: string, to: string) => void;
  help?: string;
  long?: boolean;
  choices?: readonly string[];
  focus?: boolean;
  /** It is not what it was built with. */
  onUndo?: () => void;
}) {
  const id = useId();
  const from = useRef(value);
  const shared = {
    id,
    value,
    autoFocus: focus,
    'aria-describedby': help ? `${id}-help` : undefined,
    onFocus: () => void (from.current = value),
    onBlur: () => {
      if (from.current !== value) onDone?.(from.current, value);
      from.current = value;
    },
  };
  return (
    <div className="field">
      <label className="field__label" htmlFor={id}>{label}</label>
      <div>
        {long ? <textarea {...shared} rows={1} onChange={(e) => onChange(e.target.value)} /> : <input {...shared} type="text" list={choices && `${id}-list`} spellCheck autoComplete="off" onChange={(e) => onChange(e.target.value)} />}
        {choices && <datalist id={`${id}-list`}>{choices.map((v) => <option key={v} value={v} />)}</datalist>}
        {help && <p className="help" id={`${id}-help`}>{help}</p>}
        {onUndo && <Undo of={label} onClick={onUndo} />}
      </div>
    </div>
  );
}

/** Several of them in one box. What comes out is what went in, empty ones as well: they are dropped when it is saved. */
export function Several({ between, value, onChange, ...rest }: { between: '\n' | '\n\n'; label: string; value: readonly string[]; onChange: (to: string[]) => void; onDone?: (from: string, to: string) => void; help?: string }) {
  return <Text {...rest} long value={value.join(between)} onChange={(text) => onChange(text ? text.split(between) : [])} />;
}

/** Words picked one by one, from a list or not from it. */
export function Words({ label, value, onChange, help, choices }: { label: string; value: readonly string[]; onChange: (to: string[]) => void; help?: string; choices?: readonly string[] }) {
  const id = useId();
  const [typing, setTyping] = useState('');
  const add = (word: string) => {
    const clean = word.trim();
    if (clean && !value.includes(clean)) onChange([...value, clean]);
    setTyping('');
  };
  return (
    <div className="field">
      <label className="field__label" htmlFor={id}>{label}</label>
      <div>
        <div className="words">
          {value.map((word) => (
            <button key={word} type="button" className="word" aria-label={`Take away ${word}`} onClick={() => onChange(value.filter((v) => v !== word))}>
              {word} <span aria-hidden="true">{'\u00d7'}</span>
            </button>
          ))}
          <input
            id={id}
            type="text"
            value={typing}
            list={choices && `${id}-list`}
            placeholder="add"
            autoComplete="off"
            onChange={(e) => (choices?.includes(e.target.value) ? add(e.target.value) : setTyping(e.target.value))}
            onKeyDown={(e) => {
              if (e.key !== 'Enter') return;
              e.preventDefault();
              add(typing);
            }}
            onBlur={() => add(typing)}
          />
        </div>
        {choices && <datalist id={`${id}-list`}>{choices.filter((v) => !value.includes(v)).map((v) => <option key={v} value={v} />)}</datalist>}
        {help && <p className="help">{help}</p>}
      </div>
    </div>
  );
}

function Links({ label, value, onChange, help }: { label: string; value: Project['links']; onChange: (to: Project['links']) => void; help?: string }) {
  const change = (i: number, to: object) => onChange(value.map((l, k) => (k === i ? { ...l, ...to } : l)));
  return (
    <div className="field">
      <span className="field__label">{label}</span>
      <div>
        {value.map((l, i) => (
          <div key={i} className="link">
            <input type="text" aria-label={`Text of link ${i + 1}`} placeholder="text" value={l.label} onChange={(e) => change(i, { label: e.target.value })} />
            <input type="text" aria-label={`Address of link ${i + 1}`} placeholder="https://" value={l.href} onChange={(e) => change(i, { href: e.target.value })} />
            <button type="button" className="act" aria-label={`Take away link ${i + 1}`} onClick={() => onChange(value.filter((_, k) => k !== i))}>{'\u00d7'}</button>
          </div>
        ))}
        <button type="button" className="act" onClick={() => onChange([...value, { label: '', href: '' }])}>+ link</button>
        {help && <p className="help">{help}</p>}
      </div>
    </div>
  );
}

const WIDEST = 1600; // px, twice what a page shows it at

/** As the site can use it: not too large, and without what a phone writes into a picture, such as where it was taken. */
async function prepared(file: File): Promise<Blob> {
  const picture = await createImageBitmap(file);
  const by = Math.min(1, WIDEST / picture.width);
  const canvas = new OffscreenCanvas(Math.round(picture.width * by), Math.round(picture.height * by));
  canvas.getContext('2d')!.drawImage(picture, 0, 0, canvas.width, canvas.height);
  return canvas.convertToBlob({ type: 'image/webp', quality: 0.86 });
}

export type Upload = (file: Blob, name: string) => Promise<string>;

/** A picture, or the CV. */
export function FileField({ label, value, accept, name, upload, onChange, help }: { label: string; value: string; accept: 'image/*' | 'application/pdf'; name: string; upload: Upload; onChange: (to: string) => void; help?: string }) {
  const id = useId();
  const [state, setState] = useState('');
  const take = async (file: File | undefined) => {
    if (!file) return;
    setState('reading...');
    try {
      onChange(await upload(accept === 'image/*' ? await prepared(file) : file, name));
      setState('');
    } catch (error) {
      setState(error instanceof DOMException ? 'This picture cannot be opened. Try a JPG or a PNG' : error instanceof Error ? error.message : 'That did not work');
    }
  };
  return (
    <div className="field">
      <label className="field__label" htmlFor={id}>{label}</label>
      <div>
        {value && (accept === 'image/*' ? <img className="picture" src={value} alt="" /> : <a href={value} target="_blank" rel="noreferrer">{value}</a>)}
        <div className="file">
          <input id={id} type="file" accept={accept} onChange={(e) => void take(e.target.files?.[0])} />
          {value && <button type="button" className="act" onClick={() => onChange('')}>take it away</button>}
        </div>
        <p className="help" role="status">{state || help}</p>
      </div>
    </div>
  );
}

const NTH = ['first', 'second', 'third', 'fourth'];

/** On the page only, or in the city as well. Where in the city is not asked: it goes to the place with the least to read. */
function Where({ label, content, item, onChange }: { label: string; content: Content; item: Own; onChange: (to: number | null) => void }) {
  const { pad } = item;
  return (
    <Choice
      label={label} value={pad === null ? 'page' : 'city'} options={{ page: 'on the page only', city: 'also in the city' }}
      onChange={(to) => onChange(to === 'page' ? null : quietest(content, item))}
      help={pad === null ? 'On the plain page, after Skills' : `On the plain page, and at the ${NTH[pad]} helipad under ${PLACES[pad]}, which had the least to read`}
    />
  );
}

/** A list in a list, with one open at a time as well. */
function Entries(props: Omit<ListProps, 'open' | 'onOpen'>) {
  const [open, setOpen] = useState<number | null>(null);
  return (
    <div className="entries">
      <List {...props} open={open} onOpen={setOpen} />
    </div>
  );
}

// --- The list --------------------------------------------------------------

/** What is moved goes there, for whoever has not asked for less of that. */
function smoothly(change: () => void): void {
  if (!document.startViewTransition || matchMedia('(prefers-reduced-motion: reduce)').matches) change();
  else document.startViewTransition(() => flushSync(change));
}

interface ListProps {
  kind: Kind;
  items: readonly Item[];
  content: Content;
  /** What it says on the board about the one that is open. */
  board?: (item: Item) => ReturnType<typeof boardRow>;
  /** The one that is open, by its ID. */
  open: number | null;
  onOpen: (id: number | null) => void;
  onChange: (to: (now: readonly Item[]) => readonly Item[]) => void;
  /** A project or a skill is called something else, and is found by its name. */
  onRename: (what: 'project' | 'skill', from: string, to: string) => void;
  upload: Upload;
  children?: ReactNode;
}

export function List({ kind, items, content, board, open, onOpen, onChange, onRename, upload, children }: ListProps) {
  const [asked, setAsked] = useState<number | null>(null);
  const [added, setAdded] = useState<number | null>(null);
  const adder = useRef<HTMLButtonElement>(null);
  const skills = inUse(content.skills as unknown as readonly Item[]).flatMap((g) => g.skills as string[]).filter(Boolean);

  const change = (id: number | undefined, to: object) => onChange((now) => now.map((v) => (v[ID] === id ? { ...v, ...to } : v)));
  const move = (id: number | undefined, by: 1 | -1) =>
    smoothly(() => onChange((now) => {
      const i = now.findIndex((v) => v[ID] === id);
      const to = [...now];
      [to[i], to[i + by]] = [to[i + by], to[i]];
      return to;
    }));
  const add = () => {
    const item: Item = marked(kind.blank) as Item;
    onChange((now) => (kind.first ? [item, ...now] : [...now, item]));
    setAdded(item[ID]!);
    onOpen(item[ID]!);
  };

  const field = (item: Item, f: Field) => {
    const id = item[ID];
    const shared = { label: f.label, help: f.help };
    const value = item[f.key];
    const set = (to: unknown) => change(id, { [f.key]: to });
    switch (f.kind) {
      case 'paragraphs':
        return <Several key={f.key} {...shared} between={'\n\n'} help="An empty line starts a new paragraph" value={value as string[]} onChange={set} />;
      case 'lines':
        return (
          <Several
            key={f.key} {...shared} between={'\n'} value={value as string[]} onChange={set}
            onDone={(before, after) => {
              // As many as there were: the ones that are not the same are the same ones, spelled differently.
              const [was, is] = [before.split('\n'), after.split('\n')];
              if (was.length === is.length) was.forEach((s, i) => s !== is[i] && s.trim() && is[i].trim() && !is.includes(s) && !was.includes(is[i]) && onRename('skill', s.trim(), is[i].trim()));
            }}
          />
        );
      case 'links':
        return <Links key={f.key} {...shared} value={value as Project['links']} onChange={set} />;
      case 'skills':
        return <Words key={f.key} {...shared} value={value as string[]} choices={skills} onChange={set} />;
      case 'picture':
        return <FileField key={f.key} {...shared} value={String(value)} accept="image/*" name={String(item[kind.name])} upload={upload} onChange={set} />;
      case 'where':
        return <Where key={f.key} label={f.label} content={content} item={item as unknown as Own} onChange={set} />;
      case 'entries':
        return (
          <Entries
            key={f.key} kind={ENTRY} items={value as Item[]} content={content} onRename={onRename} upload={upload}
            onChange={(to) => onChange((now) => now.map((v) => (v[ID] === id ? { ...v, [f.key]: to(v[f.key] as Item[]) } : v)))}
          />
        );
      case 'project': {
        const names = content.projects.map((p) => p.name).filter(Boolean);
        const all = value && !names.includes(String(value)) ? [String(value), ...names] : names;
        return (
          <label key={f.key} className="field">
            <span className="field__label">{f.label}</span>
            <select value={String(value)} onChange={(e) => set(e.target.value)}>
              <option value="">none</option>
              {all.map((name) => <option key={name}>{name}</option>)}
            </select>
          </label>
        );
      }
      default:
        return (
          <Text
            key={f.key} {...shared} long={f.kind === 'long'} choices={f.choices} value={String(value)} focus={id === added && f === kind.fields[0]} onChange={set}
            onDone={kind === LISTS.projects && f.key === 'name' ? (from, to) => from.trim() && to.trim() && onRename('project', from.trim(), to.trim()) : undefined}
          />
        );
    }
  };

  return (
    <>
      <button ref={adder} type="button" className="act add" onClick={add}>+ {kind.one}</button>
      <ol className="list">
        {items.map((item, i) => {
          const id = item[ID]!;
          const name = String(item[kind.name]) || `new ${kind.one}`;
          const isOpen = open === id;
          const row = isOpen ? board?.(item) : null;
          return (
            <li key={id} className="item" data-open={isOpen} data-hidden={item.hidden === true} style={{ viewTransitionName: `item-${id}` }}>
              <div className="item__row">
                <button type="button" className="item__name" aria-expanded={isOpen} onClick={() => onOpen(isOpen ? null : id)}>
                  <b>{name}</b>
                  <span>{item.hidden ? 'hidden' : kind.side(item)}</span>
                </button>
                {asked === id ? (
                  <span className="acts" role="group" aria-label={`Delete ${name}?`}>
                    delete it?
                    <button type="button" className="act act--no" onClick={() => {
                      smoothly(() => onChange((now) => now.filter((v) => v[ID] !== id)));
                      setAsked(null);
                      adder.current?.focus();
                    }}>yes</button>
                    <button type="button" className="act" autoFocus onClick={() => setAsked(null)}>no</button>
                  </span>
                ) : (
                  <span className="acts">
                    <button type="button" className="act" disabled={i === 0} aria-label={`Move ${name} up`} onClick={() => move(id, -1)}>{'\u2191'}</button>
                    <button type="button" className="act" disabled={i === items.length - 1} aria-label={`Move ${name} down`} onClick={() => move(id, 1)}>{'\u2193'}</button>
                    <button type="button" className="act" aria-label={`${item.hidden ? 'Show' : 'Hide'} ${name}`} onClick={() => change(id, { hidden: !item.hidden })}>{item.hidden ? 'show' : 'hide'}</button>
                    <button type="button" className="act" aria-label={`Delete ${name}`} onClick={() => setAsked(id)}>delete</button>
                  </span>
                )}
              </div>
              {isOpen && (
                <div className="item__form">
                  {kind.fields.map((f) => field(item, f))}
                  {row && <Board row={row} />}
                </div>
              )}
            </li>
          );
        })}
      </ol>
      {children}
    </>
  );
}
