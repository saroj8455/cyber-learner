// Every icon the site uses, from Lucide (ISC licence, https://lucide.dev). Import by name so unused ones are not shipped.
import {
  ArrowLeft, ArrowRight, Atom, Ban, Binary, Box, Bug, Cctv, Check, CircleCheck, CircleHelp, Cloud, Coins, Construction, Container, Copy, Cpu,
  Download, Eye, Factory, FileBadge, FileTerminal, FileText, Fingerprint, FlaskConical, Fuel, Gauge, Globe, Handshake, HeartPulse, History,
  Hospital, KeyRound, Lock, Map as MapIcon, Moon, MousePointerClick, Package, Pause, Play, RefreshCw, RotateCcw, Router, ScrollText, Search,
  Server, ShieldCheck, Siren, Smartphone, Sparkles, Sun, Terminal, TrainFront, TriangleAlert, Trophy, User, Worm, X,
  type IconNode,
} from 'lucide';

const all = {
  // diagram parts: these names are used in the lesson files
  person: User, phone: Smartphone, server: Server, eye: Eye, bug: Bug, doc: FileText, shield: ShieldCheck, key: KeyRound, lock: Lock, chip: Cpu,
  router: Router, cloud: Cloud, factory: Factory, coin: Coins, spark: Sparkles, term: Terminal, box: Box,
  // lines
  globe: Globe, fingerprint: Fingerprint, script: FileTerminal, container: Container, siren: Siren, atom: Atom,
  // incidents
  worm: Worm, certificate: FileBadge, heart: HeartPulse, camera: Cctv, hospital: Hospital, package: Package, fuel: Fuel, log: ScrollText,
  // interface
  train: TrainFront, map: MapIcon, flask: FlaskConical, help: CircleHelp, history: History, sun: Sun, moon: Moon, search: Search,
  next: ArrowRight, back: ArrowLeft, replay: RotateCcw, pause: Pause, play: Play, check: Check, x: X, ban: Ban, alert: TriangleAlert, copy: Copy,
  download: Download, done: CircleCheck, shift: RefreshCw, binary: Binary, handshake: Handshake, gauge: Gauge, works: Construction,
  pointer: MousePointerClick, trophy: Trophy,
} satisfies Record<string, IconNode>;

export type IconName = keyof typeof all;
export const icons: Record<string, IconNode> = all;

/** The icon's shapes as SVG text on a 24 x 24 grid, for use inside a larger drawing. */
export const iconMarkup = (name: string): string =>
  icons[name].map(([tag, attrs]) => `<${tag} ${Object.entries(attrs).map(([k, v]) => `${k}="${v}"`).join(' ')}/>`).join('');

const lineIcons: Record<string, IconName> = {
  basics: 'shield', linux: 'term', keys: 'key', web: 'globe', identity: 'fingerprint', attacks: 'bug',
  scripting: 'script', vm: 'server', cloud: 'container', response: 'siren', frontier: 'atom',
};
export const lineIcon = (trackId: string): IconName => lineIcons[trackId] ?? 'map';
