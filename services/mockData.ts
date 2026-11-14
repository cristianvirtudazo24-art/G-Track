import { ChatMessage } from '../types/index';

export const MOCK_STUDENTS = [
  { id: 1, name: 'Cristian Virtudazo', student_id: '2026-0001', class: '2026' },
  { id: 2, name: 'Maria Clara', student_id: '2026-0002', class: '2026' },
  { id: 3, name: 'Jose Rizal', student_id: '2027-0001', class: '2027' },
  { id: 4, name: 'Andres Bonifacio', student_id: '2028-0001', class: '2028' },
];

export const MOCK_LOCATIONS: any[] = [
  {
    id: 1,
    student_id: 1,
    student: { id: 1, name: 'Cristian Virtudazo', student_id: '2026-0001', class: '2026' },
    sos_status: 'safe',
    latitude: 10.2952,
    longitude: 123.8955,
    recorded_at: new Date().toISOString(),
  },
  {
    id: 2,
    student_id: 2,
    student: { id: 2, name: 'Maria Clara', student_id: '2026-0002', class: '2026' },
    sos_status: 'help',
    latitude: 10.2965,
    longitude: 123.897,
    recorded_at: new Date().toISOString(),
  },
  {
    id: 3,
    student_id: 3,
    student: { id: 3, name: 'Jose Rizal', student_id: '2027-0001', class: '2027' },
    sos_status: 'safe',
    latitude: 10.294,
    longitude: 123.8942,
    recorded_at: new Date().toISOString(),
  },
  {
    id: 4,
    student_id: 4,
    student: { id: 4, name: 'Andres Bonifacio', student_id: '2028-0001', class: '2028' },
    sos_status: 'safe',
    latitude: 10.297,
    longitude: 123.8985,
    recorded_at: new Date().toISOString(),
  },
];

export const MOCK_BROADCASTS: any[] = [
  {
    id: 'b1',
    title: 'Weather Advisory',
    message: 'Classes are suspended due to heavy rain. Please stay indoors.',
    sentBy: 'School Admin',
    timestamp: new Date(Date.now() - 7200000).toISOString(),
    targetClass: 'all',
    targetClasses: ['All'],
    status: 'outbound',
    type: 'broadcast',
  },
];

export const MOCK_CHAT_MESSAGES: Record<string, ChatMessage[]> = {
  '1': [
    {
      id: 'm1',
      sender: 'student',
      text: 'Hello admin, I am currently at the library.',
      timestamp: new Date(Date.now() - 3600000).toISOString(),
      senderName: 'Student',
    },
    {
      id: 'm2',
      sender: 'admin',
      text: 'Understood, stay safe.',
      timestamp: new Date(Date.now() - 3500000).toISOString(),
      senderName: 'Admin',
      adminId: '1',
    },
  ],
  '2': [
    {
      id: 'm3',
      sender: 'student',
      text: 'I need help with my location sync.',
      timestamp: new Date(Date.now() - 1800000).toISOString(),
      senderName: 'Student',
    },
  ],
};

export const DEFAULT_ADMINS = [
  { id: '1', name: 'Stefan Flores', email: 'hazelmaefernandez@gmail.com' },
  { id: '3', name: 'Germaine Kalimut ko', email: 'education@example.com' },
  { id: '5', name: 'Nadezhda Jade Yncierto', email: 'nadezhdajade.yncierto001@gmail.com' },
];

