# Changelog

**English** | [Português (BR)](CHANGELOG.pt-BR.md)

## 0.9.11 (alpha), January 1, 2027

> **Not checked in flight yet.** Everything below passed the checks we run outside the simulator. Please report problems in [Issues](https://github.com/gustavosjp/emb-120/issues).

### Tablet: new Emergencies page

- 114 lists of what to do, in 11 chapters: air and cabin, APU, electrical, engines, propeller and fuel, smoke, flight controls, hydraulics and gear, ice, displays and autopilot, landing and other.
- 95 of them cause the failure in the aircraft: right now, or after 1 or 5 minutes. Where it applies, you choose the side.
- You choose whether the list mends the failure or it stays.
- Steps the aircraft can measure tick by themselves. Steps to do from memory have a red edge.
- Each list says what it does: a real failure, only warnings and gauges, or only the list.
- A new flight clears all failures.
- Limits: no flames or smoke are drawn, and the steps are in English. Titles come in the tablet's six languages.

### Tablet: Now page

- A finished checklist turns green, and items the aircraft ticks by itself count too.

### Start of the flight

- On the runway, the aircraft starts ready to fly, with engines running and switches set.
- At the gate, it starts cold and dark.

### Now working (before, they were only drawn)

- **Elevator trim wheels** on the pedestal: they turn with the trim and can be moved with the mouse.
- **Emergency lights:** cabin, exit signs and the lamps outside near the wing, with their own batteries, good for about 17 minutes.
- **Yoke clocks:** they time the flight, one for each pilot.
- **ELT:** guard, switch and red light. It does not alert the simulator's ATC.
- **Trim tabs** on the elevators and ailerons now move outside.

### Brakes

- BRAKES TEST lights now come on only while the button is held and there is pressure in the line, each pair on its own hydraulic system: outboard on green, inboard on blue. A short click holds the button for 10 seconds, so you can test both with the mouse.
- LOW PRESS now follows the pressure of the emergency brake accumulator.
- The white ON light shows that the emergency brake has pressure.
- Anti-skid INOP also comes on when its electrical bus is dead.

### Cockpit

- Main cockpit sheets in 8K: sharper lettering, fine scratches, worn edges and relief on the legends.
- The whole cockpit in one light gray, overhead and breaker panels included, with a matt black glareshield and nickel toggle switches.
- DC POWER, pack, wiper, EEC, temperature and panel light knobs with the shape of the real ones.
- Dark rudder trim knob, greener APU and landing gear panels, and a PEDAL placard you can read.
- Thank you to **Hudson Frota**, whose textures on GitHub started this new look!

### Outside

- Rebuilt from the wing back: tail, smoother fuselage skin, wing tips, outboard flap and its fairing. A hole at the root of the tailplane is closed.
- Rudder in two parts, with the rear one turning further than the front one.
- All 21 static dischargers, plus vortex generators, the stall fences between flap and aileron, and the antennas on the fin.
- The pilots can now be seen in their seats from outside.

### Liveries: now 20, eight of them new

- Pantanal (PT-MFB)
- META (PT-FLY)
- TRIP, squares (PP-PTA)
- TRIP, brush strokes (PP-PTA)
- InterBrasil Star, stripes (PP-ISA)
- Passaredo, PAZ (PP-PSA)
- Air Minas (PR-UHT)
- "Silver bullet", polished metal (PR-STZ)

The paintkit was updated for the new tail. If you made your own livery, please check it on the new shape.

## 0.9.10 (alpha), December 30, 2026

> **Not checked in flight yet.** Everything below passed the checks we run outside the simulator. Please pay extra attention to takeoff, climb with one engine out, stall, landing flare and the emergency gear extension, and report problems in [Issues](https://github.com/gustavosjp/emb-120/issues).

### Flight and performance

- More engine torque at altitude, above 12,000 ft, with the drag adjusted to match, also for flight with one engine out.
- New stall speeds. Each flap position now has its own lift, besides its own drag, so the attitude at rotation and on final may change a little.
- Speed limit of 250 kt below 8,000 ft, on the airspeed indicator and in the overspeed chime. Above that, 272 kt or Mach 0.52, as before.
- Load limit with flaps up raised to +2.8 G.

### Instruments and panels

- FUEL TOTALIZER that works: FCTN changes between fuel used (FU) and fuel remaining (Fr). Hold PULL TO SET for three seconds to set it; in Fr, turn the knob to correct it by 10 lb a notch.
- New scales: T6 up to 1,200 °C, NP from 30 to 130 % and FUEL FLOW up to 1,200 lb/h for each engine.
- Air conditioning panel redone: W/S DEFOG, GASPER, CAB AT position for the cabin temperature, RAM AIR INLET and CROSS BLEED. With RAM AIR INLET open, the air conditioning packs stop. W/S DEFOG and GASPER move but have no effect yet.
- APU MASTER with three positions: the first click goes to ON, the second one goes to START and springs back.
- SERVICE and DOORS lights come on with either fueling hatch open.
- Legends of the green and blue hydraulic systems corrected.
- Smaller PACK knobs, and their click area no longer covers the BLEED switches.

### Tablet and MFD

- The tablet works out V1, VR, V2, VFS and VREF from weight, altitude and temperature. You can still type your own.
- 29 emergency checklists on the MFD and on the tablet, instead of 6.

### Cockpit

- Rudder pedals that stand on the floor, far under the instruments. The crank brings them closer to the pilot.
- Control columns in line with their wheels and with the middle of the seat, with a narrower leather boot.
- Well of the emergency gear levers fully open, and a larger LOW SPEED ALARM box.

## From 0.9.2 to 0.9.9, December 29, 2026

These versions had no download of their own. If you come from 0.9.1, all of this is new too.

- **0.9.9:** glareshield, foot wells and pedals rebuilt; angled autopilot panels; pull bar along the sill of the side windows; LOW SPEED ALARM box at the right size and place; emergency gear extension that works wherever the gear lever is.
- **0.9.8:** pilots' seats, control stand and panel surfaces rebuilt; stop at FEATHER on the condition levers (to cut the fuel, press the lever there and pull it within four seconds); softer landing, with longer shock struts and legs that move with them. There was no 0.9.7.
- **0.9.6:** the forward gear doors stay open after an emergency extension until there is pressure to shut them.
- **0.9.5:** clean textures in both cabins and on the fuselage of every livery; cockpit door and side windows in one piece; no mirror on the pilots' side of the windshield; each leg of the emergency extension drops when its own handle is pulled.
- **0.9.4:** ALT holds the altitude of the moment, not the preselected one.
- **0.9.3:** the autopilot holds the pitch attitude when no vertical mode is on.
- **0.9.2:** circuit breakers of the landing gear, nose wheel steering, ignition, electrical feathering, back-up battery, ADF 1, DME 1 and cabin lights, among others, now cut what they say.

## Older versions

See the [releases](https://github.com/gustavosjp/emb-120/releases).
