import { emptySettings, type Client, type StudioData } from './model';
const rohan: Client = {
  id: 'rohan',
  name: 'Rohan Patel (રોહન પટેલ)',
  couple: 'Rohan & Meera',
  phone: '+91 98251 44210',
  address:
    '402, Shantiniketan Residency, Vesu, Surat (૪૦૨, શાંતિનિકેતન રેસીડેન્સી, વેસુ, સુરત)',
};
const ananya: Client = {
  id: 'ananya',
  name: 'Ananya Parekh',
  couple: '',
  phone: '+91 98250 77412',
  address: 'Kutch',
};
const kavya: Client = {
  id: 'kavya',
  name: 'Kavya Desai',
  couple: '',
  phone: '+91 97240 18392',
  address: 'Ahmedabad',
};
export function fixtures(): StudioData {
  return {
    clients: [rohan, ananya, kavya],
    leads: [
      {
        id: 'lead-rohan',
        clientId: 'rohan',
        source: 'WhatsApp',
        request: 'Haldi & Wedding · 12–13 Dec 2026 · Surat',
        followup: '2026-12-09',
      },
      {
        id: 'lead-ananya',
        clientId: 'ananya',
        source: 'Walk-in',
        request: 'Pre-Wedding Portrait · Kutch',
        followup: '2026-12-11',
      },
      {
        id: 'lead-kavya',
        clientId: 'kavya',
        source: 'Phone',
        request: 'Outdoor Portrait Session · Ahmedabad',
        followup: '2026-12-11',
      },
    ],
    quotes: [],
    bookings: [],
    payments: [],
    expenses: [],
    documents: [],
    shoots: [
      {
        id: 'pre-wedding',
        clientId: 'ananya',
        name: 'Pre-Wedding Portrait',
        date: '2026-12-12',
        start: '10:00',
        end: '12:00',
        venue: 'Courtyard Lawns, Vesu, Surat',
        coverage: ['Photography'],
        crew: ['Darshan Gajera'],
      },
      {
        id: 'portrait',
        clientId: 'kavya',
        name: 'Outdoor Portrait',
        date: '2026-12-19',
        start: '16:00',
        end: '18:00',
        venue: 'Sabarmati Riverfront',
        coverage: ['Photography'],
        crew: ['Neha Desai'],
      },
    ],
    settings: {
      ...emptySettings,
      address: 'Surat, Gujarat',
      terms:
        'Estimate valid for 15 days. Advance confirms dates. Balance due on album delivery.',
      estimatePrefix: 'EST-2026-',
      orderPrefix: 'ORD-2026-',
      receiptPrefix: 'RCP-2026-',
      billPrefix: 'INV-2026-',
      packages: [
        { id: 'signature', name: 'Signature Haldi & Wedding', price: 80000 },
        { id: 'intimate', name: 'Intimate Wedding (1 Day)', price: 45000 },
        {
          id: 'destination',
          name: 'Destination Sangeet & Wedding',
          price: 115000,
        },
      ],
      team: [
        { id: 'darshan', name: 'Darshan Gajera', role: 'Owner' },
        { id: 'prince', name: 'Prince Gajera', role: 'Owner' },
        { id: 'neha', name: 'Neha Desai', role: 'Editor' },
        { id: 'kabir', name: 'Kabir Mehta', role: 'Freelancer' },
      ],
    },
  };
}
