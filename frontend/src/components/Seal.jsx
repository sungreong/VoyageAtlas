import { Plane, TrainFront, Ship, Car, Rocket, Compass } from 'lucide-react';
import { normalizeTransport } from '../config/transports';
import { landmarks } from '../utils/stampLandmarks';
import { scenePaths } from '../utils/stampScenes';

const frames = [
  'M100 8a92 92 0 1 1 0 184 92 92 0 1 1 0-184Z',
  'M30 20H170L192 43V157L170 180H30L8 157V43Z',
  'M12 105Q12 11 100 11Q188 11 188 105V163Q100 205 12 163Z',
  'M100 6L188 42V158L100 194L12 158V42Z'
];
const inks = ['#105e60','#ad3d2d','#244d85','#754780','#80541b'];
const modes = { plane:Plane, ground:Car, ship:Ship, train:TrainFront, starship:Rocket };
const date = event => event.start_datetime.slice(0,10).replaceAll('-', '.');
const pad = value => String(value).padStart(2,'0');

function Landmark({ city, event, code, country }) {
  const Icon = modes[normalizeTransport(event)] || Compass;
  const name = country ? '' : city.toLowerCase();
  if (code === 'KR' && /제주|서귀포|jeju/.test(name)) return <g>
    <circle cx="126" cy="56" r="7"/><path d="M52 78Q68 75 83 55L98 57 106 55Q118 72 148 78ZM82 57Q96 67 106 56M60 84q10-5 20 0t20 0t20 0t20 0"/>
  </g>;
  if (code === 'KR' && /서울|seoul|부산|busan|경주/.test(name)) return <g>
    <path d="M69 58Q85 58 100 46Q115 58 131 58L123 63H77ZM79 64V70M121 64V70M85 64V70M115 64V70M62 69Q100 74 138 69L128 76H72ZM75 77V86H125V77M95 86V80H105V86M68 86H132"/>
  </g>;
  if ((code === 'JP' && /도쿄|동경|tokyo|東京/.test(name)) || (code === 'FR' && /파리|paris/.test(name))) return <g>
    <path d="M100 42V52M97 52L94 68 80 86H90Q100 70 110 86H120L106 68 103 52ZM92 60H108M88 71H112M98 61L105 70M102 61L95 70M68 86H132"/>
    {/도쿄|동경|tokyo|東京/.test(name) && <circle cx="123" cy="58" r="8"/>}
  </g>;
  if (code === 'IT' && /로마|^rome$|^roma$/.test(name)) return <g>
    <path d="M63 84V59Q90 46 112 49V61L137 65V84Q100 91 63 84ZM64 70Q103 65 136 73M73 61V65M83 58V63M93 56V61M103 55V60"/>
    {[71,83,95,107,119,130].map(x => <path key={x} d={`M${x-3} 82v-5a3 3 0 0 1 6 0v5`}/>)}
  </g>;
  if (code === 'ES' && /바르셀로나|barcelona/.test(name)) return <g>
    <path d="M68 86H132M76 86L80 54 84 70 91 47 94 65 100 57 106 65 109 47 116 70 120 54 124 86ZM94 86V77L100 70 106 77V86M85 78V81M115 78V81"/>
  </g>;
  if (code === 'US' && /뉴욕|new york|nyc/.test(name)) return <g>
    <path d="M65 87H135M71 87V70H82V62H91V87M97 87V56H101V49H105V41M105 49H109V56H113V87M119 87V66H128V87M104 62V79M83 74V80"/>
  </g>;
  if (landmarks[code]) return <path transform="translate(68 49)" d={landmarks[code][1]}/>;
  if (scenePaths[code]) return <>
    <path transform="translate(67 48) scale(1.14)" d={scenePaths[code][0]}/>
    <path transform="translate(106 53) scale(.87)" d={scenePaths[code][1]} strokeWidth="3.5"/>
  </>;
  return <Icon x="80" y="46" width="40" height="40" strokeWidth="1.7"/>;
}

export default function Seal({ stamp, country, selected }) {
  const index = [...(country ? stamp.code : stamp.key)].reduce((n,ch) => (n*31+ch.codePointAt(0))>>>0,0);
  const entry = selected || stamp.first;
  const city = entry?.to_name || stamp.name;
  const shape = frames[index%frames.length];
  const units = [...stamp.name].reduce((sum,c) => sum + (c.codePointAt(0) < 128 ? .6 : 1), 0);
  const size = Math.min(27, Math.max(15, 134 / Math.max(1,units)));
  return <svg className="ink-seal" data-code={stamp.code} viewBox="0 0 200 200" aria-hidden="true"
    style={{color:inks[index%inks.length], '--tilt':[-7,5,-3,8,-5,3][index%6]+'deg'}}>
    <g fill="none" stroke="currentColor" strokeLinejoin="round" strokeLinecap="round">
      <path d={shape} strokeWidth="4"/>
      <path d={shape} strokeWidth="1.8" transform="translate(6 6) scale(.94)"/>
      <path d={shape} strokeWidth="1.3" strokeDasharray="2 4" transform="translate(10 10) scale(.9)"/>
      <g strokeWidth="3"><Landmark event={entry} city={city} code={stamp.code} country={country}/></g>
      <path d="M42 121H158M42 149H158" strokeWidth="2"/>
    </g>
    <g fill="currentColor" textAnchor="middle" fontWeight="800">
      <text x="100" y="40" fontSize="13" letterSpacing="2">✦ {stamp.code || 'VA'} ✦</text>
      <text x="100" y="113" fontSize={size} textLength={units>8 ? 134 : undefined} lengthAdjust="spacingAndGlyphs">{stamp.name}</text>
      <text x="100" y="142" fontFamily="monospace" fontSize="18">{entry ? date(entry) : '미리보기'}</text>
      <text x="100" y="165" fontSize="11" letterSpacing="1.3">{entry ? (country ? 'ENTRY' : 'VISIT')+' · '+pad(stamp.visits.length) : 'PREVIEW'}</text>
    </g>
  </svg>;
}
