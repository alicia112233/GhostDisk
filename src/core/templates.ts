import type { GhostPack } from './pack';

export const ORIENTATION_PACK: GhostPack = {
  v: 1,
  title: 'Night Owl Orientation',
  subtitle: 'University welcome week companion',
  author: 'Student Union',
  accent: '#39ff88',
  langs: ['en', 'es'],
  pages: [
    {
      id: 'welcome',
      title: 'Welcome',
      icon: '👋',
      lang: 'en',
      blocks: [
        { type: 'text', text: 'Welcome to **Orientation Week**! This guide lives entirely on your phone. No signal needed.\n- Swipe through the pages above\n- Tick off your checklist as you go\n- Search everything with the search box' },
        { type: 'callout', tone: 'ghost', text: 'This guide was resurrected from paper. Keep the printed disk: anyone can scan it again.' },
      ],
    },
    {
      id: 'schedule',
      title: 'Schedule',
      icon: '🗓️',
      lang: 'en',
      blocks: [
        {
          type: 'schedule',
          title: 'Monday',
          items: [
            { time: '09:00', title: 'Check-in and ID cards', place: 'Great Hall' },
            { time: '10:30', title: 'Campus ghost tour', place: 'Main gate', note: 'Wear comfy shoes' },
            { time: '13:00', title: 'Free lunch', place: 'Quad' },
            { time: '15:00', title: 'Club fair', place: 'Sports centre' },
            { time: '19:00', title: 'Moonlight movie', place: 'Lawn' },
          ],
        },
      ],
    },
    {
      id: 'checklist',
      title: 'Checklist',
      icon: '✅',
      lang: 'en',
      blocks: [
        {
          type: 'checklist',
          id: 'week1',
          title: 'First week',
          items: [
            { id: 'id', label: 'Collect student ID card' },
            { id: 'wifi', label: 'Set up campus Wi-Fi' },
            { id: 'library', label: 'Activate library account' },
            { id: 'advisor', label: 'Meet your academic advisor' },
            { id: 'club', label: 'Join at least one club' },
          ],
        },
      ],
    },
    {
      id: 'faq',
      title: 'FAQ',
      icon: '❓',
      lang: 'en',
      blocks: [
        {
          type: 'faq',
          items: [
            { q: 'Where do I get my ID card?', a: 'Great Hall, Monday from 09:00. Bring photo ID.' },
            { q: 'I lost something. Who do I ask?', a: 'Security office next to the main gate, open 24/7.' },
            { q: 'Is there a quiet room?', a: 'Yes, Library level 2, room 2.14.' },
          ],
        },
        {
          type: 'contacts',
          title: 'Help',
          items: [
            { name: 'Campus security', role: '24/7', detail: 'Ext. 5555' },
            { name: 'Student Union desk', role: 'Mon-Fri 9-5', detail: 'Union building, ground floor' },
          ],
        },
      ],
    },
    {
      id: 'bienvenida',
      title: 'Bienvenida',
      icon: '👋',
      lang: 'es',
      blocks: [
        { type: 'text', text: '¡Bienvenido a la **Semana de Orientación**! Esta guía funciona sin conexión.\n- Registro: lunes 09:00, Gran Salón\n- Comida gratis: 13:00 en el patio\n- Seguridad: ext. 5555' },
        {
          type: 'checklist',
          id: 'semana1',
          title: 'Primera semana',
          items: [
            { id: 'id', label: 'Recoger la tarjeta de estudiante' },
            { id: 'wifi', label: 'Configurar el Wi-Fi' },
            { id: 'club', label: 'Unirse a un club' },
          ],
        },
      ],
    },
  ],
};

export const MUSEUM_PACK: GhostPack = {
  v: 1,
  title: 'Hall of Forgotten Machines',
  subtitle: 'Self-guided exhibition tour',
  author: 'City Heritage Museum',
  accent: '#b48cff',
  pages: [
    {
      id: 'intro',
      title: 'Start here',
      icon: '🏛️',
      blocks: [
        { type: 'text', text: 'Walk the gallery clockwise. Each stop has a number on the floor.\nThis tour works in the basement vaults, where phones have no signal.' },
        { type: 'callout', tone: 'info', text: 'Flash photography is not allowed in rooms 3 and 4.' },
      ],
    },
    {
      id: 'stops',
      title: 'Stops',
      icon: '🧭',
      blocks: [
        {
          type: 'schedule',
          title: 'Tour stops',
          items: [
            { time: 'Stop 1', title: 'The 8-inch floppy (1971)', note: '80 KB on a disk the size of a dinner plate.' },
            { time: 'Stop 2', title: 'Punch cards', note: 'One card held 80 characters. A novel needed a cabinet.' },
            { time: 'Stop 3', title: 'Magnetic core memory', note: 'Hand-woven by textile workers, bit by bit.' },
            { time: 'Stop 4', title: 'The 3.5-inch floppy', note: '1.44 MB. The save icon still remembers it.' },
          ],
        },
        {
          type: 'checklist',
          id: 'passport',
          title: 'Stamp passport',
          items: [
            { id: 's1', label: 'Stop 1' },
            { id: 's2', label: 'Stop 2' },
            { id: 's3', label: 'Stop 3' },
            { id: 's4', label: 'Stop 4' },
          ],
        },
      ],
    },
  ],
};

export const CAMP_PACK: GhostPack = {
  v: 1,
  title: 'Hollow Pines Camp',
  subtitle: 'Year 7 outdoor camp',
  author: 'Ridgeview School',
  accent: '#ffb347',
  pages: [
    {
      id: 'pack',
      title: 'Packing',
      icon: '🎒',
      blocks: [
        {
          type: 'checklist',
          id: 'packing',
          title: 'Bring',
          items: [
            { id: 'sleep', label: 'Sleeping bag' },
            { id: 'torch', label: 'Torch and spare batteries' },
            { id: 'rain', label: 'Rain jacket' },
            { id: 'bottle', label: 'Water bottle' },
            { id: 'meds', label: 'Medication (labelled)' },
          ],
        },
      ],
    },
    {
      id: 'safety',
      title: 'Safety',
      icon: '🚨',
      blocks: [
        { type: 'callout', tone: 'warn', text: 'If you get lost: stay where you are, blow your whistle three times, wait.' },
        {
          type: 'contacts',
          items: [
            { name: 'Camp office', role: 'Radio channel 4', detail: 'Main lodge' },
            { name: 'First aid', role: 'Nurse on site', detail: 'Cabin 1' },
          ],
        },
      ],
    },
  ],
};

export const TEMPLATES: { id: string; label: string; pack: GhostPack }[] = [
  { id: 'orientation', label: 'University orientation', pack: ORIENTATION_PACK },
  { id: 'museum', label: 'Museum exhibition', pack: MUSEUM_PACK },
  { id: 'camp', label: 'School camp', pack: CAMP_PACK },
];
