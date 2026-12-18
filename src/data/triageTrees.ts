export interface TriageOption {
  label: string;
  nextNodeId: string;
  tone?: 'critical' | 'warning' | 'safe';
}

export interface TriageNode {
  id: string;
  question?: string;
  detail?: string;
  options?: TriageOption[];
  outcome?: {
    urgency: 'CALL 911 / EMERGENCY' | 'URGENT FIELD CARE' | 'STABILIZE & MONITOR';
    severity: 'critical' | 'high' | 'moderate';
    headline: string;
    immediateSteps: string[];
    doNotDo: string[];
  };
}

export interface TriageProtocol {
  id: 'hypothermia' | 'frostbite' | 'stranded-vehicle' | 'power-co';
  title: string;
  subtitle: string;
  startNodeId: string;
  nodes: Record<string, TriageNode>;
}

export const TRIAGE_PROTOCOLS: TriageProtocol[] = [
  {
    id: 'hypothermia',
    title: 'Hypothermia Triage',
    subtitle: 'Core temperature drop assessment and safe rewarming protocol',
    startNodeId: 'hypo-1',
    nodes: {
      'hypo-1': {
        id: 'hypo-1',
        question: 'Is the person awake, alert, and able to answer simple questions clearly?',
        detail: 'Check orientation (name, place) and normal breathing before moving the patient.',
        options: [
          { label: 'No: confused, slurred speech, drowsy, or unresponsive', nextNodeId: 'hypo-severe', tone: 'critical' },
          { label: 'Yes: awake and oriented, feeling cold', nextNodeId: 'hypo-2', tone: 'safe' },
        ],
      },
      'hypo-2': {
        id: 'hypo-2',
        question: 'Are they shivering vigorously and able to swallow warm liquids?',
        detail: 'Absence of shivering while severely cold can signal progression to severe hypothermia.',
        options: [
          { label: 'Shivering has stopped despite extreme cold / clumsy hands', nextNodeId: 'hypo-severe', tone: 'critical' },
          { label: 'Yes: active shivering, wet clothes or wind exposure', nextNodeId: 'hypo-mild', tone: 'warning' },
        ],
      },
      'hypo-severe': {
        id: 'hypo-severe',
        outcome: {
          urgency: 'CALL 911 / EMERGENCY',
          severity: 'critical',
          headline: 'Suspected Moderate-to-Severe Hypothermia',
          immediateSteps: [
            'Call emergency services (911 / 112) immediately and activate SOS beacon if stranded.',
            'Handle the person gently and keep them horizontal; sudden jolts can trigger cardiac arrest.',
            'Cut away wet clothing carefully and insulate beneath and around the body (dry blankets, sleeping pad, foil wrap).',
            'Apply warm (not hot) dry compresses only to the core: neck, armpits, chest, and groin.',
            'Monitor breathing continuously; begin CPR only if no breathing or pulse is detected after 60 seconds.',
          ],
          doNotDo: [
            'Do NOT rub or massage limbs (forces cold blood back to the heart).',
            'Do NOT immerse in hot water or use direct high heat lamps.',
            'Do NOT give liquids or food to anyone who is drowsy, confused, or vomiting.',
            'Do NOT give alcohol or caffeine.',
          ],
        },
      },
      'hypo-mild': {
        id: 'hypo-mild',
        outcome: {
          urgency: 'URGENT FIELD CARE',
          severity: 'high',
          headline: 'Mild Hypothermia Stabilization',
          immediateSteps: [
            'Move indoors or out of wind immediately; insulate from frozen ground.',
            'Replace wet clothes with dry wool/synthetic base layers and cover the head and neck.',
            'Provide warm, sweet, non-alcoholic drinks (warm broth, tea with sugar) in slow sips.',
            'Use skin-to-skin warmth inside dry sleeping bags or dry blankets if shelter heating is unavailable.',
            'Reassess every 15 minutes; escalate to emergency care if confusion or lethargy develops.',
          ],
          doNotDo: [
            'Do NOT leave the person unattended during rewarming.',
            'Do NOT apply direct boiling water bottles against bare skin.',
          ],
        },
      },
    },
  },
  {
    id: 'frostbite',
    title: 'Frostbite Care',
    subtitle: 'Evaluate tissue freezing depth and avoid refreezing damage',
    startNodeId: 'frost-1',
    nodes: {
      'frost-1': {
        id: 'frost-1',
        question: 'Can the person stay permanently in a warm shelter without any risk of refreezing?',
        detail: 'Thawing frostbitten tissue and allowing it to refreeze causes catastrophic deep tissue loss.',
        options: [
          { label: 'No: still outdoors or must walk/evacuate through freezing air', nextNodeId: 'frost-keep-frozen', tone: 'warning' },
          { label: 'Yes: inside a secure heated shelter or ambulance', nextNodeId: 'frost-2', tone: 'safe' },
        ],
      },
      'frost-2': {
        id: 'frost-2',
        question: 'What does the affected skin (fingers, toes, nose, ears) look and feel like?',
        detail: 'Compare color, firmness, and sensation without rubbing the area.',
        options: [
          { label: 'Waxy white/grayish-yellow, wooden/hard, numb, or blood-filled blisters', nextNodeId: 'frost-deep', tone: 'critical' },
          { label: 'Red, tingling, pale patches, still soft to touch (frostnip)', nextNodeId: 'frost-superficial', tone: 'warning' },
        ],
      },
      'frost-keep-frozen': {
        id: 'frost-keep-frozen',
        outcome: {
          urgency: 'URGENT FIELD CARE',
          severity: 'high',
          headline: 'Protect Tissue & Delay Active Thawing Until Shelter',
          immediateSteps: [
            'Remove tight rings, watches, and constrictive boot laces before swelling begins.',
            'Wrap affected extremities in clean, dry insulated dressings and shield completely from wind.',
            'If feet are frozen, avoid walking if rescue transport is coming; walking on thawed feet causes worse injury.',
            'Prioritize reaching a heated warming center or emergency medical facility before rewarming.',
          ],
          doNotDo: [
            'Do NOT thaw over a camp stove, exhaust pipe, or fire if refreezing could occur.',
            'Do NOT rub snow onto frostbitten skin.',
          ],
        },
      },
      'frost-deep': {
        id: 'frost-deep',
        outcome: {
          urgency: 'CALL 911 / EMERGENCY',
          severity: 'critical',
          headline: 'Deep Frostbite Medical Rewarming Protocol',
          immediateSteps: [
            'Seek emergency medical care immediately; deep frostbite requires clinical evaluation.',
            'If medical transport is delayed and shelter is secure, immerse area in warm water strictly 99-102F (37-39C) for 20-30 minutes.',
            'Test water with an uninjured wrist or elbow first; water should feel comfortably warm, never hot.',
            'Pat dry gently, place sterile gauze between individual fingers/toes, and elevate to reduce swelling.',
          ],
          doNotDo: [
            'Do NOT pop or drain frostbite blisters.',
            'Do NOT use stoves, radiators, heating pads, or hairdryers (numb skin burns instantly).',
            'Do NOT walk on thawed frostbitten feet.',
          ],
        },
      },
      'frost-superficial': {
        id: 'frost-superficial',
        outcome: {
          urgency: 'STABILIZE & MONITOR',
          severity: 'moderate',
          headline: 'Superficial Frostnip Recovery',
          immediateSteps: [
            'Move indoors immediately and tuck cold hands into armpits or hold warm dry cloths against nose/ears.',
            'Rewarm gradually using warm water (37-39C) until normal color and tingling sensation return.',
            'Keep skin dry, loose-covered, and observe for blister formation over the next 24 hours.',
          ],
          doNotDo: [
            'Do NOT rub, slap, or aggressively massage numb skin.',
            'Do NOT return outdoors without upgraded thermal wind protection.',
          ],
        },
      },
    },
  },
  {
    id: 'stranded-vehicle',
    title: 'Stranded in Vehicle',
    subtitle: 'Blizzard entrapment, exhaust CO prevention, and fuel conservation',
    startNodeId: 'veh-1',
    nodes: {
      'veh-1': {
        id: 'veh-1',
        question: 'Is a staffed, heated building clearly visible within 50 yards (45m) with safe footing?',
        detail: 'Whiteout disorientation is the leading cause of death among motorists who abandon vehicles.',
        options: [
          { label: 'No: highway, rural road, heavy drift, or poor visibility', nextNodeId: 'veh-2', tone: 'warning' },
          { label: 'Yes: safe illuminated shelter immediately next to vehicle', nextNodeId: 'veh-evac', tone: 'safe' },
        ],
      },
      'veh-2': {
        id: 'veh-2',
        question: 'Is your tailpipe completely clear of snowdrifts and ice?',
        detail: 'A blocked tailpipe fills the cabin with odorless carbon monoxide in minutes.',
        options: [
          { label: 'Blocked or unsure (deep drifting snow around rear bumper)', nextNodeId: 'veh-clear-pipe', tone: 'critical' },
          { label: 'Confirmed clear of snow and windward drift', nextNodeId: 'veh-stay', tone: 'safe' },
        ],
      },
      'veh-clear-pipe': {
        id: 'veh-clear-pipe',
        outcome: {
          urgency: 'CALL 911 / EMERGENCY',
          severity: 'critical',
          headline: 'Clear Exhaust Pipe Before Running Engine',
          immediateSteps: [
            'Turn the engine OFF immediately if you have not verified the tailpipe is clear.',
            'Step outside briefly with hazard lights on, dig at least 2 feet of clearance around the exhaust pipe, and check again every 30 minutes.',
            'Crack a downwind window 1 inch (2.5 cm) whenever running the engine for heat.',
            'Run engine and heater strictly 10 minutes per hour to preserve fuel and battery.',
            'Transmit GPS coordinates using the FrostGuard SOS SMS Generator below.',
          ],
          doNotDo: [
            'Do NOT fall asleep with the engine idling in blowing snow.',
            'Do NOT walk away from the car into low visibility.',
          ],
        },
      },
      'veh-stay': {
        id: 'veh-stay',
        outcome: {
          urgency: 'URGENT FIELD CARE',
          severity: 'high',
          headline: 'Shelter-in-Vehicle Protocol',
          immediateSteps: [
            'Stay inside the vehicle: it provides wind shelter and makes you visible to snowplows and rescue units.',
            'Tie a high-visibility cloth or vest to the antenna/door mirror and turn on dome light only while engine runs.',
            'Run engine 10 minutes per hour with a downwind window cracked; recheck tailpipe before each cycle.',
            'Huddle together, layer floor mats/spare clothing over windows for insulation, and move toes/fingers periodically.',
            'Keep one person awake to watch for plows or rescue strobe lights.',
          ],
          doNotDo: [
            'Do NOT burn candles or camp stoves inside a sealed car.',
            'Do NOT drain the car battery running headlights continuously with the engine off.',
          ],
        },
      },
      'veh-evac': {
        id: 'veh-evac',
        outcome: {
          urgency: 'STABILIZE & MONITOR',
          severity: 'moderate',
          headline: 'Controlled Short-Distance Shelter Transfer',
          immediateSteps: [
            'Put on full winter gear, take phone + emergency medications, and turn on hazard lights before exiting.',
            'Move directly to the visible building keeping constant visual reference; watch for passing plows.',
            'Notify authorities or log the abandoned vehicle hazard pin on FrostGuard once indoors.',
          ],
          doNotDo: [
            'Do NOT attempt to cross active multi-lane highways during whiteout gusts.',
          ],
        },
      },
    },
  },
  {
    id: 'power-co',
    title: 'Power Outage & CO Safety',
    subtitle: 'Preventing carbon monoxide poisoning and preserving indoor warmth',
    startNodeId: 'co-1',
    nodes: {
      'co-1': {
        id: 'co-1',
        question: 'Is anyone indoors feeling headache, dizziness, nausea, confusion, or is a CO alarm sounding?',
        detail: 'Carbon monoxide is colorless and odorless. Winter storm outages spike fatal CO poisonings.',
        options: [
          { label: 'Yes: CO alarm sounding OR flu-like symptoms indoors', nextNodeId: 'co-evacuate', tone: 'critical' },
          { label: 'No symptoms and CO alarm quiet', nextNodeId: 'co-2', tone: 'safe' },
        ],
      },
      'co-2': {
        id: 'co-2',
        question: 'Are you using or planning to use a portable generator, gas oven, charcoal grill, or propane heater?',
        detail: 'Verify safe ventilation and setback rules before activating alternate heat.',
        options: [
          { label: 'Yes: setting up backup power or fuel heat', nextNodeId: 'co-safe-heat', tone: 'warning' },
          { label: 'No: relying on passive thermal containment', nextNodeId: 'co-passive', tone: 'safe' },
        ],
      },
      'co-evacuate': {
        id: 'co-evacuate',
        outcome: {
          urgency: 'CALL 911 / EMERGENCY',
          severity: 'critical',
          headline: 'Carbon Monoxide Emergency: Evacuate to Fresh Air',
          immediateSteps: [
            'Get everyone and pets outside into fresh air IMMEDIATELY, even in freezing weather (grab coats on the way out).',
            'Call 911 / emergency services from outside the structure and report suspected CO exposure.',
            'Move to a heated neighbor home, cleared vehicle outdoors, or nearest FrostGuard Warming Center.',
            'Do not re-enter the building until fire crews verify zero CO levels with gas meters.',
          ],
          doNotDo: [
            'Do NOT open windows and stay inside hoping the air clears.',
            'Do NOT go back inside to shut off generators or collect belongings.',
          ],
        },
      },
      'co-safe-heat': {
        id: 'co-safe-heat',
        outcome: {
          urgency: 'URGENT FIELD CARE',
          severity: 'high',
          headline: 'Strict Generator & Alternate Heat Safety Rules',
          immediateSteps: [
            'Place portable generators strictly outdoors at least 20 feet (6 meters) away from windows, doors, and garages.',
            'Point generator exhaust away from the house and keep battery-powered CO detectors active on every sleeping level.',
            'Only use indoor-rated kerosene/propane heaters with an Oxygen Depletion Sensor (ODS) and cracked ventilation.',
            'Keep flammable bedding at least 3 feet (1 meter) clear of all radiant heat sources.',
          ],
          doNotDo: [
            'NEVER run a generator inside a garage, basement, porch, or shed, even with doors open.',
            'NEVER use a gas oven, stovetop, or charcoal/BBQ grill to heat living spaces.',
          ],
        },
      },
      'co-passive': {
        id: 'co-passive',
        outcome: {
          urgency: 'STABILIZE & MONITOR',
          severity: 'moderate',
          headline: 'Passive Indoor Warmth & Pipe Protection',
          immediateSteps: [
            'Close off unused rooms and gather everyone into one interior south-facing room to concentrate body heat.',
            'Stuff towels under door drafts, cover windows with heavy blankets at night, and pitch an indoor tent over beds.',
            'Open sink cabinet doors and let cold faucets drip slightly to prevent frozen burst pipes.',
            'If indoor temperatures approach 50F (10C) with infants or elders present, relocate to a listed Warming Center.',
          ],
          doNotDo: [
            'Do NOT leave refrigerators/freezers open unnecessarily (closed freezers hold safe temps up to 48 hours).',
          ],
        },
      },
    },
  },
];

export interface EmergencyKitItem {
  id: string;
  category: 'Heat & Shelter' | 'Water & Food' | 'Power & Comms' | 'Medical & CO' | 'Vehicle Kit';
  label: string;
  detail: string;
  essential: boolean;
}

export const WINTER_72H_KIT: EmergencyKitItem[] = [
  {
    id: 'kit-water',
    category: 'Water & Food',
    label: 'Drinking water (3 gallons / 12L per person)',
    detail: 'Store away from uninsulated exterior walls to avoid freezing.',
    essential: true,
  },
  {
    id: 'kit-food',
    category: 'Water & Food',
    label: '72-hour no-cook high-calorie rations + manual can opener',
    detail: 'Nuts, energy bars, canned protein, dried fruit, and infant/pet supplies.',
    essential: true,
  },
  {
    id: 'kit-blankets',
    category: 'Heat & Shelter',
    label: 'Sub-zero sleeping bags, wool blankets & thermal foil bivvy',
    detail: 'One insulated ground layer per person to block cold floor conduction.',
    essential: true,
  },
  {
    id: 'kit-layers',
    category: 'Heat & Shelter',
    label: 'Dry wool/synthetic base layers, hats, waterproof mitts',
    detail: 'Avoid cotton; wet cotton accelerates heat loss rapidly.',
    essential: true,
  },
  {
    id: 'kit-powerbank',
    category: 'Power & Comms',
    label: '20,000mAh+ charged power bank + cables (kept warm)',
    detail: 'Store lithium batteries in an inner pocket; freezing cold cuts capacity by 50%.',
    essential: true,
  },
  {
    id: 'kit-radio',
    category: 'Power & Comms',
    label: 'NOAA weather radio (hand-crank or AA batteries) + LED headlamp',
    detail: 'Receive storm alerts if cellular towers lose backup power.',
    essential: true,
  },
  {
    id: 'kit-co',
    category: 'Medical & CO',
    label: 'Battery-operated Carbon Monoxide (CO) detector + spare batteries',
    detail: 'Critical safeguard during grid outages and backup heating.',
    essential: true,
  },
  {
    id: 'kit-meds',
    category: 'Medical & CO',
    label: '7-day prescription medications + first-aid & chemical hand warmers',
    detail: 'Include sterile gauze for frostbite dressings and backup glasses.',
    essential: true,
  },
  {
    id: 'kit-shovel',
    category: 'Vehicle Kit',
    label: 'Collapsible snow shovel, ice scraper & sand/cat litter traction',
    detail: 'Keep tailpipe clear of drifts and establish tire grip on black ice.',
    essential: false,
  },
  {
    id: 'kit-tow',
    category: 'Vehicle Kit',
    label: 'Jumper cables / jump starter, tow strap & high-vis distress cloth',
    detail: 'Maintain fuel tank at least half full throughout winter storm watches.',
    essential: false,
  },
];
