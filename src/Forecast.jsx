import React, { useState, useRef, useLayoutEffect } from 'react'
import {
  ChevronLeft,
  ChevronRight,
  CloudSun,
  Moon,
  Wind,
  Droplets,
  Eye,
  Sun,
  CloudRain,
  Gauge,
} from 'lucide-react'
import { byId } from './weather'

function details(s) {
  return [
    ['湿度', Droplets, s.humidity + '%'],
    ['降水概率', CloudRain, s.rain + '%'],
    [s.speed > 0 ? '西风' : '东风', Wind, Math.abs(s.speed) + ' km/h'],
    ['能见度', Eye, s.visibility + ' km'],
    ['紫外线指数', Sun, s.uv],
    ['气压', Gauge, { storm: 803, snow: 813, fog: 812 }[s.id] ?? 819, 'hPa'],
  ].map(([label, Icon, value, unit]) => ({ label, Icon, value: unit ? value + ' ' + unit : value }))
}

function ForecastItem({ item }) {
  const { icon, label, Icon, value, min } = item
  const Symbol = Icon || { partly: CloudSun, stars: Moon }[icon] || byId[icon].Icon
  return (
    <div className="reading">
      <span>{label}</span>
      <Symbol
        className={icon}
        role="img"
        aria-label={icon === 'partly' ? '局部多云' : byId[icon]?.name || label}
      />
      <strong>
        {value}
        {min && <small>{min}</small>}
      </strong>
    </div>
  )
}

const names = ['逐小时预报', '七日预报', '天气详情']
export default function Forecast({ weather: s }) {
  const [tab, setTab] = useState(0)
  const [bounds, setBounds] = useState([true, false])
  const rail = useRef()
  const items = tab === 0 ? s.hourly : tab === 1 ? s.days : details(s)
  function check() {
    const { scrollLeft, clientWidth, scrollWidth } = rail.current
    setBounds([scrollLeft < 2, scrollLeft + clientWidth >= scrollWidth - 2])
  }
  useLayoutEffect(() => {
    rail.current.scrollLeft = 0
    const observer = new ResizeObserver(check)
    observer.observe(rail.current)
    check()
    return () => observer.disconnect()
  }, [tab, s.id])
  function scroll(direction) {
    const el = rail.current
    const step = el.firstChild.getBoundingClientRect().width
    const count = Math.max(1, Math.round(el.clientWidth / step) - 1)
    el.scrollBy({
      left: step * count * direction,
      behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'instant' : 'smooth',
    })
  }
  return (
    <section className="forecast" aria-label="天气预报">
      <header>
        {names.map((name, i) => (
          <button key={name} aria-pressed={tab === i} onClick={() => setTab(i)}>
            {name}
          </button>
        ))}
        {!bounds.every(Boolean) && (
          <div className="arrows">
            <button className="round" aria-label="上一组" disabled={bounds[0]} onClick={() => scroll(-1)}>
              <ChevronLeft />
            </button>
            <button className="round" aria-label="下一组" disabled={bounds[1]} onClick={() => scroll(1)}>
              <ChevronRight />
            </button>
          </div>
        )}
      </header>
      <div className={'rail tab' + tab} ref={rail} onScroll={check} tabIndex={0} aria-label={names[tab]}>
        {items.map((item) => (
          <ForecastItem item={item} key={item.label} />
        ))}
      </div>
    </section>
  )
}
