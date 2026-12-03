export type Lang = 'en' | 'pt';

export interface BilingualText {
  en: string;
  pt: string;
}

export interface ContactInfo {
  name: string;
  phone: string;
  location: BilingualText;
  email: string;
  linkedinUrl: string;
  linkedinDisplay: string;
  websiteUrl: string;
  websiteDisplay: string;
}

export interface ObjectiveItem {
  id: string;
  label: string;
  text: BilingualText;
}

export interface EducationItem {
  id: string;
  degree: BilingualText;
  institution: string;
  period: BilingualText;
  coursework: BilingualText;
}

export interface SkillItem {
  id: string;
  name: string;
  ptName?: string;
}

export interface SkillCategory {
  id: string;
  name: BilingualText;
  skills: SkillItem[];
}

export interface BulletItem {
  id: string;
  text: BilingualText;
  tags?: string[];
}

export interface ExperienceItem {
  id: string;
  role: BilingualText;
  company: string;
  period: BilingualText;
  location: BilingualText;
  bullets: BulletItem[];
}

export interface ProjectItem {
  id: string;
  title: BilingualText;
  description: BilingualText;
  linkLabel?: BilingualText;
  linkUrl?: string;
  tags?: string[];
}

export interface MasterBank {
  contact: ContactInfo;
  objectives: ObjectiveItem[];
  educations: EducationItem[];
  skillCategories: SkillCategory[];
  experiences: ExperienceItem[];
  projects: ProjectItem[];
  extraCurriculars: BulletItem[];
  leadership: BulletItem[];
}

export type SectionKey =
  | 'objective'
  | 'education'
  | 'skills'
  | 'experience'
  | 'projects'
  | 'extraCurricular'
  | 'leadership';

export interface SelectedExperience {
  experienceId: string;
  bulletIds: string[];
}

export interface SelectedSkillCategory {
  categoryId: string;
  skillIds: string[];
}

export interface ResumeVariant {
  id: string;
  name: string;
  language: Lang;
  updatedAt: string;
  sectionOrder: SectionKey[];
  visibleSections: Record<SectionKey, boolean>;
  showPhone: boolean;
  showLinkedin: boolean;
  showWebsite: boolean;
  selectedObjectiveId: string | null;
  customObjective: string;
  selectedEducationIds: string[];
  showCourseworkIds: string[];
  selectedSkills: SelectedSkillCategory[];
  selectedExperiences: SelectedExperience[];
  selectedProjectIds: string[];
  selectedExtraCurricularIds: string[];
  selectedLeadershipIds: string[];
}

export interface AppState {
  uiLang: Lang;
  bank: MasterBank;
  variants: ResumeVariant[];
  activeVariantId: string;
}
