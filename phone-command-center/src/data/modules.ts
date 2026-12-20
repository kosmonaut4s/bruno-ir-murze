// Die 10 Module laut Projektplan. `phase` = Etappe, in der das Modul
// echte Funktionen bekommt. `limits` hält ehrlich fest, was Android NICHT erlaubt.
export type ModuleId =
  | 'command' | 'storage' | 'media' | 'apps' | 'email'
  | 'battery' | 'privacy' | 'files' | 'automation' | 'assistant';

export type ModuleInfo = {
  id: ModuleId;
  number: string;
  title: string;
  icon: string;
  summary: string;
  phase: number;
  features: string[];
  limits: string[];
};

export const MODULES: ModuleInfo[] = [
  {
    id: 'command', number: '01', title: 'AI Command Center', icon: '◎', phase: 1,
    summary: 'Systemzustand, Hinweise und Schnellaktionen auf einen Blick.',
    features: ['Speicher-, Akku- und Geräteübersicht (live)', 'Modulübersicht', 'Später: KI-Empfehlungen'],
    limits: [],
  },
  {
    id: 'storage', number: '02', title: 'Storage Manager', icon: '▤', phase: 2,
    summary: 'Speicheranalyse, große Dateien, Downloads, Duplikate.',
    features: ['Belegung nach Kategorien', 'Größte Dateien', 'Duplikatsuche per Hash'],
    limits: ['Kein Zugriff auf private App-Ordner anderer Apps', 'Cache anderer Apps kann nicht automatisch geleert werden'],
  },
  {
    id: 'media', number: '03', title: 'Photo & Video Manager', icon: '▣', phase: 2,
    summary: 'Fotos sortieren, ähnliche Bilder finden, Videos analysieren.',
    features: ['MediaStore-Index', 'Ähnliche Fotos', 'Große Videos'],
    limits: ['Löschen von Medien erfordert jedes Mal eine System-Bestätigung'],
  },
  {
    id: 'apps', number: '04', title: 'App Manager', icon: '◫', phase: 3,
    summary: 'Installierte Apps, Größe, Berechtigungen, Nutzung.',
    features: ['App-Liste mit Größe', 'Berechtigungen je App', 'Direktlinks in die Systemeinstellungen'],
    limits: ['Nutzungsdaten nur mit Sonderzugriff „Nutzungsdatenzugriff“', 'Deinstallation nur über System-Dialog'],
  },
  {
    id: 'email', number: '05', title: 'Email Manager', icon: '✉', phase: 4,
    summary: 'Gmail-Integration, Sortierung, alte und unnötige Mails.',
    features: ['Gmail OAuth', 'Kategorien und Großversender', 'Alte Mails finden'],
    limits: ['Braucht Google-OAuth-Freigabe; sensible Gmail-Scopes erfordern Google-Prüfung für Veröffentlichung'],
  },
  {
    id: 'battery', number: '06', title: 'Battery & Performance', icon: '⚡', phase: 3,
    summary: 'Akku, Temperatur, Last und Empfehlungen.',
    features: ['Akkustand und Ladezustand (live)', 'Energiesparmodus', 'Verlauf'],
    limits: ['Akkuverbrauch pro App liefert Android Drittanbieter-Apps nicht zuverlässig'],
  },
  {
    id: 'privacy', number: '07', title: 'Privacy & Security', icon: '⛨', phase: 3,
    summary: 'Berechtigungsanalyse und Sicherheitsüberblick.',
    features: ['Apps mit riskanten Berechtigungen', 'Sicherheitscheckliste'],
    limits: ['Berechtigungen anderer Apps können nur angezeigt, nicht geändert werden'],
  },
  {
    id: 'files', number: '08', title: 'File Manager', icon: '▥', phase: 4,
    summary: 'Dokumente, PDF, ZIP, Downloads, Suche.',
    features: ['Ordner durchsuchen', 'PDF/ZIP-Übersicht', 'Suche'],
    limits: ['Voller Dateizugriff braucht „Alle Dateien verwalten“ – für Google Play nur eingeschränkt erlaubt'],
  },
  {
    id: 'automation', number: '09', title: 'Automation Center', icon: '↻', phase: 5,
    summary: 'Regeln, Erinnerungen, periodische Checks.',
    features: ['Periodische Speicherchecks', 'Erinnerungen', 'Smart Actions mit Bestätigung'],
    limits: ['Hintergrundaufgaben werden von Android/One UI gedrosselt'],
  },
  {
    id: 'assistant', number: '10', title: 'AI Personal Assistant', icon: '✦', phase: 5,
    summary: 'Befehle in natürlicher Sprache, z. B. „Finde die größten unnötigen Dateien“.',
    features: ['Claude-API über eigenen Server-Proxy', 'Vorschläge statt automatischer Ausführung'],
    limits: ['Claude-Pro-Abo enthält keine API-Nutzung: eigenes API-Budget nötig', 'API-Schlüssel nie in der App'],
  },
];

export const getModule = (id: string) => MODULES.find((m) => m.id === id);
