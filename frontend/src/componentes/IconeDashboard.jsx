// Ícones locais: não dependem do carregamento de fontes externas.
const caminhos = {
  health_and_safety: 'M12 22s8-3.5 8-11V5l-8-3-8 3v6c0 7.5 8 11 8 11ZM12 7v8M8 11h8',
  grid_view: 'M3 3h7v7H3zM14 3h7v7h-7zM3 14h7v7H3zM14 14h7v7h-7z',
  clinical_notes: 'M8 3h8l4 4v14H4V3h4ZM16 3v5h4M8 12h8M8 16h8',
  notifications: 'M18 8a6 6 0 0 0-12 0c0 7-3 7-3 9h18c0-2-3-2-3-9ZM10 21h4',
  notifications_active: 'M18 8a6 6 0 0 0-12 0c0 7-3 7-3 9h18c0-2-3-2-3-9ZM10 21h4M3 3 1 6M21 3l2 3',
  analytics: 'M4 3v18h17M8 16v-4M13 16V7M18 16v-7',
  calendar_today: 'M3 6h18v15H3zM3 10h18M7 3v6M17 3v6',
  tune: 'M3 6h18M3 12h18M3 18h18M8 3v6M16 9v6M10 15v6',
  logout: 'M10 3H4v18h6M10 12h11M17 8l4 4-4 4',
  menu: 'M3 6h18M3 12h18M3 18h18',
  search: 'M10.5 3a7.5 7.5 0 1 0 0 15 7.5 7.5 0 0 0 0-15ZM16 16l5 5',
  assignment_add: 'M9 4H5v17h14V9M9 3h6v4H9zM17 2v8M13 6h8M8 12h5M8 16h8',
  person_add: 'M15 8a4 4 0 1 1-8 0 4 4 0 0 1 8 0ZM3 21v-2a8 8 0 0 1 13-6M19 12v8M15 16h8',
  person: 'M16 7a4 4 0 1 1-8 0 4 4 0 0 1 8 0ZM4 21v-2a8 8 0 0 1 16 0v2',
  sync: 'M20 10a8 8 0 0 0-14-5L3 8M3 3v5h5M4 14a8 8 0 0 0 14 5l3-3M21 21v-5h-5',
  group: 'M15 7a4 4 0 1 1-8 0 4 4 0 0 1 8 0ZM3 21v-2a8 8 0 0 1 16 0v2M17 4a4 4 0 0 1 0 8M21 21v-2a7 7 0 0 0-3-6',
  check_circle: 'M22 12a10 10 0 1 1-20 0 10 10 0 0 1 20 0ZM7 12l3 3 7-7',
  warning: 'M12 3 2 21h20L12 3ZM12 9v5M12 17v.2',
  query_stats: 'M3 3v18h18M5 15l5-5 4 3 6-7M17 6h3v3',
  trending_up: 'M3 17l7-7 4 4 7-7M15 7h6v6',
  verified: 'M12 22s8-3.5 8-11V5l-8-3-8 3v6c0 7.5 8 11 8 11ZM8 12l3 3 5-6',
  arrow_forward: 'M4 12h16M14 6l6 6-6 6',
  chevron_left: 'm15 5-7 7 7 7',
  chevron_right: 'm9 5 7 7-7 7',
  bolt: 'm13 2-9 12h7l-1 8 10-13h-7z',
  fitness_center: 'M6 7v10M3 9v6M18 7v10M21 9v6M6 12h12',
  campaign: 'M3 9v6h5l11 5V4L8 9H3ZM8 15l2 6h3l-2-5M22 10v4',
  description: 'M5 3h9l5 5v13H5zM14 3v6h5M8 13h8M8 17h8',
};
export default function IconeDashboard({nome, className = ''}) {
  return <svg className={`cd-icone ${className}`} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" focusable="false"><path d={caminhos[nome] || caminhos.description}/></svg>;
}
