import React, { useEffect, useRef, useState } from 'react'
import { createRoot } from 'react-dom/client'
import { start } from './scene/engine'
import { ChevronDown, MapPin, VolumeX, Volume2, Maximize, Minimize, Check } from 'lucide-react'
import { model, scenes, cities, clearAt, timeString, byId, weekdays } from './weather'
import { ambience } from './audio'
import Forecast from './Forecast'
import './style.css'

function Landscape({ weather, onThunder }) {
  const canvas = useRef(),
    overlay = useRef(),
    current = useRef(weather)
  useEffect(() => {
    current.current = weather
  }, [weather])
  const [unavailable, setUnavailable] = useState(false)
  useEffect(() => {
    const surface = canvas.current
    let stop
    function initialize() {
      try {
        stop = start(surface, overlay.current, current, onThunder)
        setUnavailable(false)
      } catch (e) {
        console.error(e)
        setUnavailable(true)
      }
    }
    function lost(event) {
      event.preventDefault()
      stop?.()
      setUnavailable(true)
    }
    surface.addEventListener('webglcontextlost', lost)
    surface.addEventListener('webglcontextrestored', initialize)
    initialize()
    return () => {
      surface.removeEventListener('webglcontextlost', lost)
      surface.removeEventListener('webglcontextrestored', initialize)
      stop?.()
    }
  }, [])
  return (
    <>
      {unavailable && (
        <p role="status" className="notice">
          动态场景暂不可用，请检查 WebGL 2 支持
        </p>
      )}
      <div aria-hidden="true" style={{ position: 'fixed', inset: 0, zIndex: -1 }}>
        {[canvas, overlay].map((ref, i) => (
          <canvas key={i} ref={ref} style={{ position: 'absolute', width: '100%', height: '100%' }} />
        ))}
      </div>
    </>
  )
}
function Brand() {
  return (
    <div className="brand">
      <svg
        viewBox="0 0 64 46"
        fill="none"
        stroke="currentColor"
        strokeWidth="1.85"
        strokeLinecap="round"
        strokeLinejoin="round"
        aria-hidden="true"
      >
        <path d="M2 40 22 16l13 15m-4-5 8-8 22 22H2Z" />
        <circle cx="49" cy="13" r="6.5" />
        {Array.from({ length: 7 }, (_, i) => (
          <path key={i} transform={'rotate(' + (i * 45 - 90) + ' 49 13)'} d="M49 1v2.5" />
        ))}
      </svg>
      云境<span>模拟数据</span>
    </div>
  )
}
function Toolbar({ active, select, sound, toggleSound }) {
  const [full, setFull] = useState(false)
  useEffect(() => {
    const update = () => setFull(!!document.fullscreenElement)
    document.addEventListener('fullscreenchange', update)
    return () => document.removeEventListener('fullscreenchange', update)
  }, [])
  async function toggleFull() {
    if (!document.fullscreenEnabled) {
      setFull(!full)
      document.body.classList.toggle('immersive', !full)
      return
    }
    if (document.fullscreenElement) await document.exitFullscreen()
    else await document.documentElement.requestFullscreen()
  }
  return (
    <header className="toolbar">
      <Brand />
      <nav aria-label="天气场景">
        {scenes.map(({ id, name, Icon }) => (
          <button key={id} aria-pressed={active === id} onClick={() => select(id)}>
            <Icon />
            {name}
          </button>
        ))}
      </nav>
      <div className="tools">
        <button className="round" onClick={toggleSound} aria-label={sound ? '关闭环境音' : '开启环境音'}>
          {sound ? <Volume2 /> : <VolumeX />}
        </button>
        <button className="round" onClick={toggleFull} aria-label={full ? '退出全屏' : '全屏'}>
          {full ? <Minimize /> : <Maximize />}
        </button>
      </div>
    </header>
  )
}

function Conditions({ s, minutes, setTime, city, setCity }) {
  const [popup, show] = useState('')
  const ref = useRef()
  useEffect(() => {
    if (!popup) return
    function dismiss(e) {
      if (e.key === 'Escape' || (e.type === 'pointerdown' && !ref.current.contains(e.target))) show('')
    }
    document.addEventListener('pointerdown', dismiss)
    document.addEventListener('keydown', dismiss)
    return () => {
      document.removeEventListener('pointerdown', dismiss)
      document.removeEventListener('keydown', dismiss)
    }
  }, [popup])
  return (
    <main className="conditions">
      <div className="location" ref={ref}>
        <h1>
          <button aria-expanded={popup === 'city'} onClick={() => show(popup === 'city' ? '' : 'city')}>
            <MapPin />
            {cities[city][0]}
            <ChevronDown />
          </button>
        </h1>
        <button
          className="clock"
          title="调整模拟时间"
          aria-expanded={popup === 'time'}
          onClick={() => show(popup === 'time' ? '' : 'time')}
        >
          {s.date.getMonth() + 1}月{s.date.getDate()}日 <span>星期{weekdays[s.date.getDay()]}</span>{' '}
          {timeString(minutes)}
        </button>
        {popup === 'city' && (
          <div className="popup">
            {cities.map(([name], i) => (
              <button
                key={name}
                onClick={() => {
                  setCity(i)
                  show('')
                }}
              >
                {name}
                {i === city && <Check />}
              </button>
            ))}
          </div>
        )}
        {popup === 'time' && (
          <div className="popup time">
            <label>
              模拟时间 <strong>{timeString(minutes)}</strong>
            </label>
            <input
              type="range"
              aria-label="模拟时间"
              min="0"
              max="1439"
              value={minutes}
              onChange={(e) => setTime(+e.target.value)}
            />
            <div>
              <span>00:00</span>
              <span>12:00</span>
              <span>23:59</span>
            </div>
          </div>
        )}
      </div>
      <div key={s.id + city} className="summary" aria-live="polite">
        <div className="now">
          <div className="degree">
            {s.temp}
            <sup>°</sup>
          </div>
          <div className="condition">
            <s.Icon />
            {s.name}
          </div>
        </div>
        <div className="range">
          <span>最高 {s.high}°</span>
          <span>最低 {s.low}°</span>
          <span>体感 {s.temp + s.feel}°</span>
        </div>
      </div>
    </main>
  )
}

function App() {
  const [city, setCity] = useState(0)
  const [{ id, minutes, dayOffset }, setScene] = useState({ id: 'sun', minutes: 930, dayOffset: 0 })
  const [sound, setSound] = useState(false)
  const player = useRef(null)
  const weather = model(id, minutes, city, dayOffset)
  function toggleSound() {
    if (player.current) {
      player.current.close()
      player.current = null
    } else player.current = ambience()
    setSound(!!player.current)
  }
  useEffect(() => {
    player.current?.update(id)
  }, [sound, id])
  useEffect(() => () => player.current?.close(), [])
  function changeTime(value) {
    setScene(({ id, dayOffset }) => ({
      dayOffset: dayOffset + Math.floor(value / 1440),
      id: ['sun', 'sunset', 'stars'].includes(id) ? clearAt((value % 1440) / 60) : id,
      minutes: value % 1440,
    }))
  }
  useEffect(() => {
    const timer = setTimeout(() => changeTime(minutes + 1), 60000)
    return () => clearTimeout(timer)
  }, [minutes])
  return (
    <div className={'app ' + id}>
      <Landscape weather={weather} onThunder={() => player.current?.thunder()} />
      <Toolbar
        active={id}
        select={(id) => setScene({ id, minutes: byId[id].minutes, dayOffset })}
        sound={sound}
        toggleSound={toggleSound}
      />
      <Conditions {...{ city, setCity, minutes }} setTime={changeTime} s={weather} />
      <Forecast weather={weather} />
    </div>
  )
}

createRoot(document.getElementById('root')).render(<App />)
