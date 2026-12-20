import { Plane, TrainFront, Car, Ship } from 'lucide-react';
import './TransportPicker.css';

const TRANSPORT_OPTIONS = [
  { value: 'plane', label: '비행기', Icon: Plane },
  { value: 'train', label: '기차', Icon: TrainFront },
  { value: 'car', label: '자동차', Icon: Car },
  { value: 'ship', label: '배', Icon: Ship }
];

export default function TransportPicker({ label, value, onChange }) {
  const selected = value === 'ground' ? 'car' : value;
  return (
    <div className="trip-transport" role="group" aria-label={label}>
      {TRANSPORT_OPTIONS.map(({ value: mode, label: name, Icon }) => (
        <button key={mode} type="button" aria-pressed={selected === mode} onClick={() => onChange(mode)}>
          <Icon size={16} aria-hidden="true" />{name}
        </button>
      ))}
    </div>
  );
}
