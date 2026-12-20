import { useEffect, useState } from 'react';
import { FileVideo, ImageOff } from 'lucide-react';

export default function FilePreview({ file }) {
  const [url, setUrl] = useState('');
  const [broken, setBroken] = useState(false);
  useEffect(() => {
    if (!file.type.startsWith('image/')) return;
    const src = URL.createObjectURL(file);
    setUrl(src);
    return () => URL.revokeObjectURL(src);
  }, [file]);
  if (broken) return <ImageOff size={20}/>;
  return url ? <img onError={() => setBroken(true)} alt="" loading="lazy" src={url}/> : <FileVideo size={22}/>;
}
