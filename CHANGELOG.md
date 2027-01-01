# Changelog

**English** | [Português (BR)](CHANGELOG.pt-BR.md)

## 0.9.11 (alpha), January 1, 2027

> **Not checked in flight yet.** It passed the checks we run outside the simulator. No download of its own for now: to use it, compile the source.

- **Tablet, Emergencies page:** 114 lists of what to do, and 95 of them cause the failure in the aircraft, at once or after 1 or 5 minutes. There are no flames or smoke, some failures only move warnings and pointers, and the steps are in English.
- **Now working:** elevator trim wheels, emergency lights, yoke clocks, ELT and the trim tabs outside.
- **Cockpit:** 8K sheets in light gray, overhead knobs with the shape of the real ones, and brake tests, LOW PRESS and INOP corrected.
- **Outside:** rebuilt from the wing back, pilots seen in their seats, and 20 liveries, eight of them new.
- **Start of the flight:** on the runway the aircraft starts ready, with engines running; at the gate everything is off.
- **Tablet, Now page:** a finished checklist turns green, and items the aircraft ticks by itself count too.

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
