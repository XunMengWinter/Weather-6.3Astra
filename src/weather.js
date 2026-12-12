import { Sun, Cloud, CloudLightning, Snowflake, Haze, Sunset, Sparkle } from 'lucide-react'

export const scenes = [
  ['sun', '晴天', Sun, 930, 22, 25, 12, 1, 42, 5, 20, 4, 9],
  ['cloud', '多云', Cloud, 840, 19, 23, 13, 0, 64, 25, 15, 2, -13],
  ['storm', '雷雨', CloudLightning, 990, 16, 21, 12, -2, 91, 98, 3, 1, 32],
  ['snow', '暴雪', Snowflake, 630, -4, 0, -8, -5, 95, 96, 0.4, 1, -26],
  ['fog', '大雾', Haze, 485, 12, 18, 9, -1, 98, 18, 0.2, 1, 4],
  ['sunset', '日落', Sunset, 1115, 18, 25, 12, 0, 56, 5, 18, 0, 8],
  ['stars', '星空', Sparkle, 1320, 14, 25, 12, -1, 62, 2, 23, 0, 6],
].map(([id, name, Icon, minutes, temp, high, low, feel, humidity, rain, visibility, uv, speed]) => ({
  id,
  name,
  Icon,
  minutes,
  temp,
  high,
  low,
  feel,
  humidity,
  rain,
  visibility,
  uv,
  speed,
  wind: speed * 7,
}))
export const cities = [
  ['大理市', 0],
  ['丽江市', -3],
  ['昆明市', 1],
  ['香格里拉市', -6],
]
export const byId = Object.fromEntries(scenes.map((s) => [s.id, s]))
export const pad = (x) => String(x).padStart(2, '0')
export const weekdays = '日一二三四五六'
export const timeString = (m) => pad(Math.floor(m / 60)) + ':' + pad(m % 60)
export function clearAt(hour) {
  if (hour >= 18.15 && hour < 19.3) return 'sunset'
  return hour < 6.75 || hour >= 19.3 ? 'stars' : 'sun'
}
export function model(id, minutes, city, dayOffset = 0) {
  const date = new Date(2026, 11, 12 + dayOffset)
  const hour = minutes / 60
  const s = byId[id],
    shift = cities[city][1]
  const high = s.high + shift,
    low = s.low + shift
  const cycle = (h) => 0.5 + 0.5 * Math.cos(((h - 14.5) * Math.PI) / 12)
  const tempAt = (h) => {
    if (['sun', 'sunset', 'stars'].includes(id)) {
      // The three fair-weather presets share a daily temperature curve.
      const knots = [
        [0, 13],
        [5, 12],
        [9, 16],
        [14, 25],
        [15.5, 22],
        [18.58, 18],
        [22, 14],
        [24, 13],
      ]
      const i = knots.findIndex(([time]) => time > h)
      const [a, start] = knots[i - 1],
        [b, end] = knots[i]
      return Math.round(start + ((end - start) * (h - a)) / (b - a)) + shift
    }
    return Math.max(
      low,
      Math.min(high, Math.round(s.temp + shift + (cycle(h) - cycle(s.minutes / 60)) * (high - low) * 0.78)),
    )
  }
  const temp = tempAt(hour)
  const hourly = Array.from({ length: 24 }, (_, i) => {
    const h = (Math.floor(hour) + i) % 24
    const clear = clearAt(h + 0.5)
    let icon = clear
    if (i === 0) icon = id
    else if ((id === 'snow' && i < 9) || (id === 'storm' && i < 4) || (id === 'fog' && i < 3)) icon = id
    else if (id !== 'sun' && i < 7 && id !== 'stars' && id !== 'sunset') icon = 'cloud'
    else if (clear === 'sun' && i > 1 && i % 7 < 5) icon = 'partly'
    return { label: i ? pad(h) + ':00' : '现在', icon, value: (i ? tempAt(h) : temp) + '°' }
  })
  const days = Array.from({ length: 7 }, (_, i) => ({
    label: i ? '周' + weekdays[(date.getDay() + i) % 7] : '今天',
    icon: [['stars', 'sunset'].includes(id) ? 'sun' : id, 'partly', 'cloud', 'storm', 'cloud', 'sun', 'sun'][
      i
    ],
    value: high + [0, -1, -3, -5, -4, -1, 1][i] + '°',
    min: low + [0, 1, 0, -2, -2, -1, 0][i] + '°',
  }))
  return { ...s, date, hour, high, low, temp, hourly, days, uv: hour < 7 || hour > 18 ? 0 : s.uv }
}
