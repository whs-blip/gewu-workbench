// All layers run on the same clock. No network requests or audio before the pilot opts in.
export function createAudio() {
  let ctx, active = false, master, mix, hall, air, turbine, drive, motor, wash
  let score, starlight, windowFilter, friction, players, keys, bassWave
  let crowd, roomAt=0
  let zone=-1, album=-1, beatIndex=0, musicAt=0, stride=.94, leg=1
  let next = 0, last = -1, bar = 0, lastHit = -1, muteTimer
  const hz = note => 440 * 2 ** ((note - 69) / 12)
  const chords = [
    [38, 53, 57, 64, 69], [34, 53, 57, 62, 65],
    [41, 53, 60, 64, 67], [36, 55, 58, 62, 67],
    [38, 53, 57, 60, 64], [33, 52, 55, 60, 67],
    [34, 53, 57, 60, 65], [36, 50, 55, 60, 64]
  ]

  function gain(level, out) {
    const g = ctx.createGain()
    g.gain.value = level
    g.connect(out)
    return g
  }
  function filter(type, freq, q, out) {
    const f = ctx.createBiquadFilter()
    f.type = type
    f.frequency.value = freq
    f.Q.value = q
    f.connect(out)
    return f
  }
  function pan(x, out) {
    const p = ctx.createStereoPanner()
    p.pan.value = x
    p.connect(out)
    return p
  }
  function osc(type, frequency, out, start = 0, end = 0) {
    const o = ctx.createOscillator()
    if (typeof type==='string') o.type=type
    else o.setPeriodicWave(type)
    o.frequency.value = frequency
    o.connect(out)
    o.start(start)
    if (end) o.stop(end)
    return o
  }
  function move(param, value, smooth = .085) {
    const t = ctx.currentTime
    param.cancelScheduledValues(t)
    param.setTargetAtTime(value, t, smooth)
  }

  function setup() {
    master = gain(0, ctx.destination)
    const limiter = ctx.createDynamicsCompressor()
    limiter.threshold.value = -1.5
    limiter.knee.value = 0
    limiter.ratio.value = 20
    limiter.attack.value = .001
    limiter.release.value = .05
    limiter.connect(gain(.75, master))
    const shelf = filter('highshelf', 6200, .7, limiter)
    shelf.gain.value = -4.5
    mix = ctx.createDynamicsCompressor()
    mix.threshold.value = -14
    mix.ratio.value = 3.2
    mix.knee.value = 18
    mix.attack.value = .008
    mix.release.value = .22
    mix.connect(shelf)

    // Diffuse canyon reflection with a short gap before the first rooftop echo.
    const rate = ctx.sampleRate
    const ir = ctx.createBuffer(2, Math.floor(rate * 2.2), rate)
    for (let c = 0; c < 2; c++) {
      const data = ir.getChannelData(c)
      let tail = 0
      for (let i = Math.floor(rate * .042); i < data.length; i++) {
        tail = .74 * tail + .26 * (Math.random() * 2 - 1)
        data[i] = tail * (1 - i/data.length) ** 4
      }
    }
    hall = ctx.createConvolver()
    hall.buffer = ir
    hall.connect(filter('highpass', 165, .7, gain(.48, mix)))

    // Lift fans and turbine respond separately to forward thrust and overdrive.
    drive = gain(.044, mix)
    drive.connect(gain(.25, hall))
    const chamber = filter('lowpass', 310, .85, drive)
    motor = [
      osc('triangle', 48, chamber),
      osc('sine', 96, gain(.45, chamber)),
      osc('sine', 99, gain(.21, chamber))
    ]
    const noise = ctx.createBuffer(1, rate * 12, rate)
    const a = noise.getChannelData(0)
    for (let i = 0; i < a.length; i++) a[i] = Math.random() * 2 - 1
    friction = ctx.createBuffer(1, rate*2, rate)
    friction.getChannelData(0).set(a.subarray(0,rate*2))
    // Flecks of rain pattering on glass, baked into the shared turbulent noise loop.
    for (let i = 0; i < 390; i++) {
      const pos = Math.floor(Math.random() * (a.length - .04 * rate))
      const f = Math.random() * 2300 + 720
      const amp = .18 + Math.random() ** 3 * 1.7
      for (let j = 0; j < .04 * rate; j++) {
        const t = j/rate
        a[pos+j] += amp * Math.sin(6.283 * f * t * (1 + 6*t)) * Math.exp(-164*t)
      }
    }
    function stream(out, speed) {
      const s = ctx.createBufferSource()
      s.buffer = noise
      s.loop = true
      s.playbackRate.value = speed
      s.connect(out)
      s.start(0, Math.random() * 12)
    }
    windowFilter=filter('lowpass',15800,.68,mix)
    wash = gain(.045, windowFilter)
    for (const side of [-1,1]) {
      const rain = filter('bandpass', 2900, .82, pan(side * .73, wash))
      osc('sine', side < 0 ? .095 : .063, gain(550, rain.frequency))
      stream(rain, side < 0 ? .91 : 1.02)
    }
    air = gain(.12, mix)
    turbine = filter('bandpass', 240, .85, air)
    for (const f of [.11,.156]) osc('sine', f, gain(33, turbine.frequency))
    stream(turbine, .67)
    const pass = filter('bandpass', 430, .92, hall)
    air.connect(pass)
    score=gain(1,mix)
    score.connect(hall)
    starlight=gain(0,mix)
    starlight.connect(hall)
    const stage=gain(1,mix)
    stage.connect(gain(.39,hall))
    players=records.map(()=>{
      const bus=gain(0,stage)
      return {bus,piano:pan(-.22,bus),lead:pan(.12,bus),drums:pan(.37,bus)}
    })
    const wave=harmonics=>ctx.createPeriodicWave(new Float32Array(harmonics.length),Float32Array.from(harmonics))
    keys=wave([0,1,.23,.065,.049,.021,.012])
    bassWave=wave([0,1,.53,.26,.18,.094,.024,.031])
    next = ctx.currentTime + .04
  }

  // Gentle overlapping chord swells. Two slightly detuned sections leave the centre for the car.
  function strings(t) {
    const notes = chords[bar++ % chords.length]
    const env = gain(0, score)
    const stars=gain(0,starlight)
    stars.gain.setValueAtTime(0,t)
    stars.gain.linearRampToValueAtTime(.67,t+3.7)
    stars.gain.linearRampToValueAtTime(0,t+11)
    osc('sine', hz(notes[3]+12), stars, t, t+11)
    osc('sine', hz(notes[4]+12)*1.002, stars, t, t+11)
    env.gain.setValueAtTime(0, t)
    env.gain.linearRampToValueAtTime(.036, t + 3.1)
    env.gain.linearRampToValueAtTime(.029, t + 7.6)
    env.gain.linearRampToValueAtTime(0, t + 12.5)
    osc('triangle', hz(notes[0]), gain(1.35, env), t, t + 12.6)
    for (const side of [-1,1]) {
      const soft = filter('lowpass', 340, .45, pan(side * .68, env))
      soft.frequency.setValueAtTime(340, t)
      soft.frequency.linearRampToValueAtTime(side < 0 ? 880 : 690, t + 5.4)
      soft.frequency.linearRampToValueAtTime(360, t + 12.5)
      notes.slice(1).forEach((note, i) => {
        const voice = osc(i % 2 ? 'triangle' : 'sawtooth', hz(note), soft, t + .13*i, t + 12.6)
        voice.detune.value = side * (2 + i * .55)
      })
    }
  }
  function chime(finish = false) {
    if (!active || ctx.currentTime - lastHit < .24) return
    lastHit = ctx.currentTime
    const notes = finish ? [62,69,74,76,81] : [69,76]
    notes.forEach((note, i) => {
      const start = lastHit + .02 + i * .158
      const env = gain(0, pan((i % 2 ? 1 : -1) * .28, mix))
      env.connect(hall)
      env.gain.setValueAtTime(.0001, start)
      env.gain.linearRampToValueAtTime(.105 / (1 + i*.11), start + .018)
      env.gain.exponentialRampToValueAtTime(.0001, start + 2.5)
      osc('sine', hz(note), env, start, start + 2.52)
      osc('sine', hz(note) * 2.013, gain(.22, env), start, start + 2.52)
    })
  }
  // The three records share a small trio. Roots are written in the bass
  // register, followed by the four notes played by the pianist's left hand.
  const records = [
    // 雨落蓝调 · F major, swung quarters
    { bpm:82, beats:4, swing:.65, changes:[
      [41,57,60,64,67],[38,54,60,63,69],[31,58,62,65,69],[36,58,62,64,69],
      [33,55,60,64,71],[38,54,60,64,69],[31,58,62,65,69],[36,53,58,62,67]
    ], melody:[76,74,72,0, 69,0,75,78, 77,74,70,0, 0,72,74,76,
               79,76,72,0, 69,0,72,78, 77,74,69,70, 0,67,70,72] },
    // 午夜渡船 · D minor, slow waltz
    { bpm:74, beats:3, swing:.52, changes:[
      [38,53,57,60,64],[34,53,57,60,65],[31,53,58,62,69],[33,55,58,61,64],
      [38,53,57,62,64],[41,55,57,60,64],[40,55,58,62,65],[33,55,58,61,65]
    ], melody:[69,0,72, 77,76,0, 74,70,69, 67,0,73, 74,0,77, 79,76,72, 70,0,67, 65,64,0] },
    // 天台微风 · B flat, syncopated bossa
    { bpm:106, beats:4, swing:.5, changes:[
      [34,53,57,60,62],[31,53,56,59,62],[36,55,58,62,63],[41,55,57,62,63],
      [38,53,57,60,64],[31,53,57,59,64],[36,55,58,62,63],[41,53,57,62,63]
    ], melody:[74,77,81,0, 80,77,0,74, 75,0,79,74, 72,69,0,72,
               76,77,0,69, 71,74,0,77, 75,74,72,0, 69,72,75,0] }
  ]

  function transient(out,at,level,attack,tail,sustain=0) {
    const env=gain(0,out)
    env.gain.setValueAtTime(0,at)
    env.gain.linearRampToValueAtTime(level,at+attack)
    if(sustain) env.gain.exponentialRampToValueAtTime(level*.08,at+attack+tail*sustain)
    env.gain.exponentialRampToValueAtTime(.00001,at+attack+tail)
    return env
  }

  function brush(out,at,frequency,volume,attack,tail) {
    const source=ctx.createBufferSource()
    source.buffer=friction
    source.connect(filter('bandpass',frequency,.82,transient(out,at,volume,attack,tail)))
    source.start(at,Math.random(),attack+tail)
  }

  function step(area,pace,at) {
    const steel=area===1, hard=steel?1:.57
    const foot=pan(leg*.17,mix)
    leg=-leg
    foot.connect(gain(area===3?.67:.22,hall))
    const size=.96+Math.random()*.08
    const force=(.53+.47*pace)*(.87+Math.random()*.23)*hard
    // Low heel impact, a shorter sole scuff, then the resonances of the floor.
    const thump=osc('sine',131*size,transient(foot,at,.135*force,.003,.17),at,at+.18)
    thump.frequency.exponentialRampToValueAtTime(58*size,at+.08)
    brush(foot,at,steel?1230:690,.17*force,.004,.087)
    brush(foot,at+.067,steel?2300:1420,.05*force,.014,.12)
    if(area===4){
      brush(foot,at+.014,3950,.139*force,.008,.165)
      brush(foot,at+.081,2460,.095*force,.009,.176)
    }
    for (const f of steel?[279,614,1322]:[336]) {
      const tail=steel?.29:.12
      osc('sine',f*size,transient(foot,at,.024*force*(290/f),.004,tail),at,at+tail+.01)
    }
  }

  function key(out,at,note,level,length) {
    const f=hz(note)
    osc(keys,f,transient(out,at,level,.009,length,.69),at,at+length+.015)
    // The tine is struck slightly off the harmonic, then dies before the body.
    osc('sine',f*4.014,transient(out,at,level*.17,.003,.23),at,at+.24)
  }

  function jazzBeat(at,n) {
    const {bpm,beats,swing,changes,melody}=records[album]
    const beat=60/bpm, b=n%beats, bar=Math.floor(n/beats)%changes.length
    const chord=changes[bar], root=chord[0]
    const {bus,piano,lead,drums}=players[album]
    const waltz=album===1, bossa=album===2
    const upbeat=at+beat*swing
    const energy=.91+.09*Math.cos(n*1.73)
    // Root, chord tone, fifth and chromatic approach into the following bar.
    if(!b || album===0 || b===2){
      const approach=changes[(bar+1)%changes.length][0]+(bar%2?1:-1)
      const note=[root,chord[1]-12,root+7,approach][b]
      const f=hz(note), len=beat*(waltz?1.95:1.43)
      const bass=osc(bassWave,f*1.028,transient(bus,at,.145*energy,.014,len,.58),at,at+len+.02)
      bass.frequency.exponentialRampToValueAtTime(f,at+.09)
      brush(bus,at,590,.029,.003,.11)
    }
    const comp=waltz ? b!==0 : b===0||b===(bossa?1:2)||(bossa&&b===3&&bar%2===0)
    if(comp){
      const start=b===0||waltz?at+.013:upbeat
      for(let k=1;k<5;k++) key(piano,start+.008*k,chord[k],(b?.025:.037)*energy,beat*(b?1.36:2.73))
    }
    const note=melody[n%melody.length]
    if(note) {
      const start=(n+bar)%3===1?upbeat:at+.018
      key(lead,start,note,.055*energy,beat*(waltz?2.87:2.08))
    }
    const accent=waltz?b===1:b%2
    brush(drums,at,accent?3150:1670,(accent?.041:.021)*energy,accent?.011:.09,beat*.81)
    if(accent) brush(drums,upbeat,5470,.018,.004,.145)
  }

  // Overlapping short, pitched vowel sounds form distant, unintelligible conversation.
  // Bake the two sides once, then vary their rate and level as the listener moves indoors.
  function marketVoices(){
    const bed=gain(0,mix)
    bed.connect(gain(.64,hall))
    const rate=12000, vowels=[[690,1170],[420,1830],[380,835],[535,1230],[325,1620]]
    for(const side of [-1,1]){
      const buf=ctx.createBuffer(1,rate*9,rate)
      const data=buf.getChannelData(0)
      for(let voice=0;voice<7;voice++){
        const base=104+Math.random()*129
        let at=Math.random()*.6
        while(at<8.55){
          const span=.083+Math.random()*.19, tone=base*(.88+Math.random()*.22)
          const slope=Math.random()*.32-.16
          const [a,b]=vowels[Math.floor(Math.random()*vowels.length)]
          for(const f of [a,b]){
            const harmonic=2*Math.PI*Math.round(f/tone)*tone/rate
            const amp=(f===a?.042:.017)*(.46+Math.random()*.54)
            const start=Math.floor(at*rate),len=Math.round(span*rate)
            for(let j=0;j<len;j++){
              const x=j/len
              data[start+j]+=amp*4*x*(1-x)*Math.sin(j*harmonic*(1+slope*x))
            }
          }
          at+=span+.012+(Math.random()<.29?Math.random()*.81:0)
        }
      }
      const loop=ctx.createBufferSource()
      loop.buffer=buf;loop.loop=true;loop.playbackRate.value=side<0?.94:1.08
      loop.connect(filter('lowpass',1290,.62,pan(side*.67,bed)))
      loop.start(0,Math.random()*8)
    }
    return bed
  }

  function roomSounds(area,at){
    const out=pan(Math.random()*1.46-.73,mix)
    out.connect(gain(.39,hall))
    const ring=(t,f,amp,len)=>osc('sine',f,transient(out,t,amp,.004,len,.51),t,t+len+.01)
    const k=.94+Math.random()*.12
    if(area===4){
      brush(out,at,1180,.069,.15,.74)
      if(Math.random()<.36) for(let i=0;i<2;i++)ring(at+.184*i,1650*k,.013,.49)
    }else if(area===5 || area===10){
      // A ladle on the rim of a bowl, or a smaller espresso cup and saucer.
      const pitch=(area===5?965:1440)*k
      for(let j=0;j<2;j++){
        const t=at+j*.17
        ring(t,pitch,.022-j*.009,.31)
        ring(t,pitch*1.65,.011,.14)
        brush(out,t,3160,.047,.002,.064)
      }
      brush(out,at+.31,area===5?3390:1320,area===5?.049:.082,.081,.79)
    }else if(area===6){
      for(let j=0;j<3;j++) brush(out,at+j*.12,3200,.026*Math.random(),.001,.029)
    }else if(area===7){
      brush(out,at,2030,.039,.087,.406)
      for(let j=0;j<3;j++){
        const t=at+j*.103
        const drop=ring(t,(790+Math.random()*820)*k,.015,.129)
        drop.frequency.exponentialRampToValueAtTime(2750,t+.076)
      }
    }else if(area===8){
      brush(out,at,1930,.039,.034,.165)
      brush(out,at+.106,980,.064,.063,.246)
    }else if(area===9){
      const sequence=Math.random()<.5?[67,72,76,79]:[81,76,72,69]
      sequence.forEach((note,i)=>{
        const t=at+.086*i
        osc('triangle',hz(note),transient(out,t,.034,.006,.164,.49),t,t+.18)
      })
    }
  }

  function soundscape(area,pace,record,dt) {
    const indoors=area>=2 && area!==4
    const changed=area!==zone
    const selection=area===2||area===6||area===10||(area===4&&record===2)?record:-1
    if(changed || selection!==album){
      zone=area
      move(windowFilter.frequency,indoors?790:15800,.23)
      move(score.gain,selection>=0?0:area===3?1.17:area===1?.76:area>=4?.59:1,.49)
      move(starlight.gain,area===3?.026:0,.93)
      if(area>=4 && !crowd) crowd=marketVoices()
      if(crowd)move(crowd.gain,[.51,.31,.11,.069,.043,.25,.24][area-4]||0,.32)
      roomAt=last+.36
      if(selection>=0)move(players[selection].bus.gain,area===4?.57:area===10?.75:1,.105)
    }
    if(area>=4 && last>=roomAt){
      roomSounds(area,last+.023)
      roomAt=last+(area===9?.79:1.42)+Math.random()*(area===9?1.2:3.08)
    }
    if(selection!==album) {
      if(album>=0) move(players[album].bus.gain,0,.18)
      album=selection
      if(album>=0){
        musicAt=last+.04
        beatIndex=0
      }
    }
    // Audio-clock lookahead keeps the trio together through variable render rates.
    if(album>=0) {
      const beat=60/records[album].bpm
      if(musicAt<last) musicAt=last+.012
      while(musicAt<last+.42) {
        jazzBeat(musicAt,beatIndex++)
        musicAt+=beat
      }
    }
    if(area && pace>.075) {
      stride+=Math.min(.28,dt)*3.1*pace**.78
      if(stride>=1) { step(area,pace,last+.008); stride-=1 }
    }else stride=.94
  }

  function update(speed, boost, proximity, area=0, pace=0, record=0) {
    if (!active || ctx.currentTime - last < .05) return
    const dt=ctx.currentTime-last
    last = ctx.currentTime
    soundscape(area,pace,record,dt)
    if (next < last + .5) {
      next = Math.max(next, last + .02)
      strings(next)
      next += 8
    }
    const pitch = 48 + 43 * speed + 19 * boost
    move(motor[0].frequency, pitch)
    move(motor[1].frequency, pitch * 2.01)
    move(motor[2].frequency, pitch * 2.02 + 2.6 + boost * 7)
    move(drive.gain, area?0:.042 + speed * .035 + boost * .024,.21)
    move(turbine.frequency, 240 + 480 * speed + 780 * boost + proximity * 245)
    move(air.gain, area===4?.117:area>=2?.026:area===1?.103:.12 + speed * (.125 + .18 * proximity) + boost * .065,.19)
    move(wash.gain, area===4?.085:area>=2?.029:area===1?.082:.042 + .02 * speed + .012 * boost,.21)
  }

  function resume() {
    if (ctx && active && !document.hidden && ctx.state !== 'running') ctx.resume().catch(() => {})
  }
  function toggle(enabled) {
    if (!ctx && !enabled) return
    if (!ctx) {
      const Context = window.AudioContext || window.webkitAudioContext
      if (!Context) return
      ctx = new Context()
      ctx.resume().catch(() => {})
      setup()
      document.addEventListener('visibilitychange', () => {
        if (document.hidden) ctx.suspend().catch(() => {})
        else resume()
      })
      document.addEventListener('pointerdown', resume)
      document.addEventListener('keydown', resume)
    }
    active = enabled
    if (!enabled && hornOut) move(hornOut.gain,0,.03)
    clearTimeout(muteTimer)
    if (enabled) resume()
    move(master.gain, enabled ? .84 : .0001, enabled ? .16 : .06)
    if (!enabled) muteTimer = setTimeout(() => ctx.suspend().catch(() => {}), 370)
  }
  function splash(){
    if(!active)return
    const at=ctx.currentTime
    brush(mix,at,395,.51,.009,.32)
    brush(mix,at+.045,2250,.28,.025,.46)
    for(let i=0;i<14;i++){
      const t=at+.18+Math.random()*.66
      const drop=pan(Math.random()*1.38-.69,mix), freq=440+Math.random()*1580
      brush(drop,t,3900,.086,.002,.094)
      const pop=osc('sine',freq,transient(drop,t,.023,.002,.047),t,t+.056)
      pop.frequency.exponentialRampToValueAtTime(freq*1.5,t+.037)
    }
  }
  let hornOut
  function horn(){
    if(!active)return false
    if(hornOut)move(hornOut.gain,0,.022)
    hornOut=gain(.079,mix)
    hornOut.connect(gain(.7,hall))
    const now=ctx.currentTime+.02
    for(const [offset,length] of [[0,.245],[.47,.245],[.96,.95]]){
      const t=now+offset,end=t+length
      const voice=gain(0,hornOut)
      voice.gain.setValueAtTime(0,t)
      voice.gain.linearRampToValueAtTime(1,t+.052)
      voice.gain.linearRampToValueAtTime(.78,end-.053)
      voice.gain.exponentialRampToValueAtTime(.0001,end+.13)
      brush(voice,t,730,.5,.028,.15)
      for(const [f,a] of [[146.8,1],[219.2,.55],[294.9,.22]]){
        const pipe=osc('triangle',f*.975,gain(a,voice),t,end+.14)
        pipe.frequency.linearRampToValueAtTime(f,t+.065)
        pipe.frequency.linearRampToValueAtTime(f*.99,end+.07)
      }
    }
    return true
  }
  return {toggle, update, chime, splash, horn, get context(){return ctx},get enabled(){return active},
    duck(on){if(active)move(master.gain,on?.32:.84,on?.055:.32)}
  }
}
