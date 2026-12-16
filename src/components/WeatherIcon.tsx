import { Sun, CloudSun, Cloud, CloudFog, CloudDrizzle, CloudRain, CloudSnow, CloudLightning, Moon, CloudMoon } from 'lucide-react';
import { wmo } from '../lib/weather';

export function WeatherIcon({ code, size = 22, night = false, className = '' }: { code: number; size?: number; night?: boolean; className?: string }) {
  const k = wmo(code).kind;
  const p = { size, strokeWidth: 1.7 };
  switch (k) {
    case 'sun': return night ? <Moon {...p} className={`text-ink ${className}`} /> : <Sun {...p} className={`wx-sun text-yellow ${className}`} />;
    case 'partly': return night ? <CloudMoon {...p} className={`wx-cloud text-ink ${className}`} /> : <CloudSun {...p} className={`wx-cloud text-yellow ${className}`} />;
    case 'cloud': return <Cloud {...p} className={`wx-cloud text-ink/80 ${className}`} />;
    case 'fog': return <CloudFog {...p} className={`wx-cloud text-mute ${className}`} />;
    case 'drizzle': return <CloudDrizzle {...p} className={`wx-rain text-blue ${className}`} />;
    case 'rain': return <CloudRain {...p} className={`wx-rain text-blue ${className}`} />;
    case 'snow': return <CloudSnow {...p} className={`wx-cloud text-ink ${className}`} />;
    default: return <CloudLightning {...p} className={`wx-storm text-yellow ${className}`} />;
  }
}
