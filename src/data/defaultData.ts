import { AppState, MasterBank, ResumeVariant, SectionKey } from '../types/cv';

export const DEFAULT_SECTION_ORDER: SectionKey[] = [
  'objective',
  'education',
  'skills',
  'experience',
  'projects',
  'extraCurricular',
  'leadership',
];

export function createEmptyBank(): MasterBank {
  return {
    contact: {
      name: '',
      phone: '',
      location: { en: '', pt: '' },
      email: '',
      linkedinUrl: '',
      linkedinDisplay: '',
      websiteUrl: '',
      websiteDisplay: '',
    },
    objectives: [],
    educations: [],
    skillCategories: [],
    experiences: [],
    projects: [],
    extraCurriculars: [],
    leadership: [],
  };
}

export const SAMPLE_BANK: MasterBank = {
  contact: {
    name: 'Alex Morgan',
    phone: '+1 (415) 555-0192',
    location: { en: 'San Francisco, CA', pt: 'São Paulo, SP (Remoto)' },
    email: 'alex.morgan@example.com',
    linkedinUrl: 'https://linkedin.com/in/alexmorgan',
    linkedinDisplay: 'linkedin.com/in/alexmorgan',
    websiteUrl: 'https://alexmorgan.dev',
    websiteDisplay: 'alexmorgan.dev',
  },
  objectives: [
    {
      id: 'obj-fullstack',
      label: 'Full-Stack Software Engineer',
      text: {
        en: 'Software Engineer with 4+ years of experience building scalable web applications and distributed APIs, seeking full-time Full-Stack or Backend engineering roles.',
        pt: 'Engenheiro de Software com mais de 4 anos de experiência desenvolvendo aplicações web escaláveis e APIs distribuídas, buscando oportunidades em tempo integral como Full-Stack ou Backend.',
      },
    },
    {
      id: 'obj-frontend',
      label: 'Frontend / Design Systems Focus',
      text: {
        en: 'Frontend-focused Software Engineer specializing in React, TypeScript, and high-performance user interfaces, seeking Senior Frontend opportunities.',
        pt: 'Engenheiro de Software focado em Frontend, especializado em React, TypeScript e interfaces de alta performance, buscando oportunidades como Frontend Sênior.',
      },
    },
  ],
  educations: [
    {
      id: 'edu-1',
      degree: {
        en: 'B.S. in Computer Science',
        pt: 'Bacharelado em Ciência da Computação',
      },
      institution: 'University of California, Berkeley',
      period: { en: '2017 - 2021', pt: '2017 - 2021' },
      coursework: {
        en: 'Data Structures & Algorithms, Distributed Systems, Databases, Operating Systems',
        pt: 'Estruturas de Dados e Algoritmos, Sistemas Distribuídos, Banco de Dados, Sistemas Operacionais',
      },
    },
  ],
  skillCategories: [
    {
      id: 'cat-langs',
      name: { en: 'Languages', pt: 'Linguagens' },
      skills: [
        { id: 'sk-ts', name: 'TypeScript' },
        { id: 'sk-js', name: 'JavaScript' },
        { id: 'sk-py', name: 'Python' },
        { id: 'sk-go', name: 'Go' },
        { id: 'sk-sql', name: 'SQL' },
        { id: 'sk-java', name: 'Java' },
      ],
    },
    {
      id: 'cat-tech',
      name: { en: 'Frameworks & Tools', pt: 'Frameworks e Ferramentas' },
      skills: [
        { id: 'sk-react', name: 'React' },
        { id: 'sk-next', name: 'Next.js' },
        { id: 'sk-node', name: 'Node.js' },
        { id: 'sk-postgres', name: 'PostgreSQL' },
        { id: 'sk-redis', name: 'Redis' },
        { id: 'sk-docker', name: 'Docker' },
        { id: 'sk-aws', name: 'AWS' },
        { id: 'sk-graphql', name: 'GraphQL' },
        { id: 'sk-k8s', name: 'Kubernetes' },
      ],
    },
    {
      id: 'cat-soft',
      name: { en: 'Practices & Soft Skills', pt: 'Práticas e Soft Skills' },
      skills: [
        { id: 'sk-sysdesign', name: 'System Design', ptName: 'Arquitetura de Sistemas' },
        { id: 'sk-cicd', name: 'CI/CD' },
        { id: 'sk-agile', name: 'Agile / Scrum', ptName: 'Metodologias Ágeis / Scrum' },
        { id: 'sk-mentor', name: 'Mentorship', ptName: 'Mentoria Técnica' },
      ],
    },
  ],
  experiences: [
    {
      id: 'exp-1',
      role: {
        en: 'Senior Software Engineer',
        pt: 'Engenheiro de Software Sênior',
      },
      company: 'Acme Cloud Technologies',
      period: { en: 'Mar 2023 - Present', pt: 'Mar 2023 - Atual' },
      location: { en: 'San Francisco, CA', pt: 'San Francisco, CA (Remoto)' },
      bullets: [
        {
          id: 'b-1-1',
          tags: ['backend', 'performance'],
          text: {
            en: 'Architected an event-driven billing pipeline in Node.js and PostgreSQL, reducing invoice processing latency by 62% across 180K+ monthly accounts.',
            pt: 'Arquitetei um pipeline de faturamento orientado a eventos em Node.js e PostgreSQL, reduzindo a latência de processamento em 62% para mais de 180 mil contas mensais.',
          },
        },
        {
          id: 'b-1-2',
          tags: ['frontend', 'design-system'],
          text: {
            en: 'Led the migration of the customer analytics dashboard to React and TypeScript, cutting bundle size by 38% and boosting Lighthouse performance from 64 to 96.',
            pt: 'Liderei a migração do dashboard de analytics para React e TypeScript, reduzindo o tamanho do bundle em 38% e elevando a nota do Lighthouse de 64 para 96.',
          },
        },
        {
          id: 'b-1-3',
          tags: ['backend', 'cloud'],
          text: {
            en: 'Introduced Redis caching and query optimization for high-traffic reporting endpoints, decreasing database CPU utilization by 45% during peak load.',
            pt: 'Implementei cache com Redis e otimização de queries em endpoints de alta demanda, reduzindo o uso de CPU do banco em 45% nos horários de pico.',
          },
        },
        {
          id: 'b-1-4',
          tags: ['leadership', 'mentoring'],
          text: {
            en: 'Mentored 4 junior engineers through weekly code reviews and architecture RFCs, accelerating team feature delivery velocity by 25%.',
            pt: 'Mentorei 4 engenheiros juniores por meio de code reviews semanais e RFCs de arquitetura, acelerando a velocidade de entrega do time em 25%.',
          },
        },
        {
          id: 'b-1-5',
          tags: ['devops', 'reliability'],
          text: {
            en: 'Automated end-to-end CI/CD pipelines with GitHub Actions and Docker, shrinking deployment time from 28 minutes to under 6 minutes with zero-downtime rollbacks.',
            pt: 'Automatizei pipelines de CI/CD com GitHub Actions e Docker, reduzindo o tempo de deploy de 28 para menos de 6 minutos com rollbacks sem indisponibilidade.',
          },
        },
        {
          id: 'b-1-6',
          tags: ['frontend', 'accessibility'],
          text: {
            en: 'Built a shared accessible UI component library (WCAG 2.1 AA) adopted by 3 product squads, eliminating duplicated styling code across 40+ views.',
            pt: 'Criei uma biblioteca compartilhada de componentes acessíveis (WCAG 2.1 AA) adotada por 3 squads, eliminando código duplicado em mais de 40 telas.',
          },
        },
      ],
    },
    {
      id: 'exp-2',
      role: {
        en: 'Software Engineer',
        pt: 'Engenheiro de Software',
      },
      company: 'NovaPay Fintech',
      period: { en: 'Jun 2021 - Feb 2023', pt: 'Jun 2021 - Fev 2023' },
      location: { en: 'New York, NY', pt: 'Nova York, NY (Remoto)' },
      bullets: [
        {
          id: 'b-2-1',
          tags: ['backend', 'api'],
          text: {
            en: 'Developed REST and GraphQL microservices powering real-time transaction notifications for 500K+ active users with 99.95% uptime.',
            pt: 'Desenvolvi microsserviços REST e GraphQL para notificações de transações em tempo real para mais de 500 mil usuários ativos com 99,95% de disponibilidade.',
          },
        },
        {
          id: 'b-2-2',
          tags: ['frontend', 'product'],
          text: {
            en: 'Implemented multi-step merchant onboarding flows in React and Next.js, increasing completed sign-ups by 19% within the first quarter.',
            pt: 'Implementei fluxos de onboarding multi-etapas em React e Next.js, aumentando a taxa de cadastros concluídos em 19% no primeiro trimestre.',
          },
        },
        {
          id: 'b-2-3',
          tags: ['testing', 'quality'],
          text: {
            en: 'Expanded automated unit and integration test coverage from 35% to 84%, cutting post-release production bugs by half.',
            pt: 'Ampliei a cobertura de testes unitários e de integração de 35% para 84%, reduzindo pela metade os bugs em produção pós-release.',
          },
        },
        {
          id: 'b-2-4',
          tags: ['data', 'python'],
          text: {
            en: 'Built Python anomaly-detection scripts that flagged fraudulent payment spikes 15 minutes faster than legacy batch jobs.',
            pt: 'Desenvolvi scripts em Python para detecção de anomalias que sinalizaram picos de fraude 15 minutos mais rápido que os jobs em lote legados.',
          },
        },
      ],
    },
  ],
  projects: [
    {
      id: 'proj-1',
      tags: ['frontend', 'fullstack'],
      title: { en: 'QueryPulse Analytics', pt: 'QueryPulse Analytics' },
      description: {
        en: 'Built an open-source SQL query profiler using React, Node.js, and PostgreSQL EXPLAIN visualizations; adopted by 1,200+ developers with 450+ GitHub stars.',
        pt: 'Criei um analisador open-source de queries SQL usando React, Node.js e visualizações de EXPLAIN no PostgreSQL; adotado por mais de 1.200 devs com 450+ estrelas no GitHub.',
      },
      linkLabel: { en: '(Live Demo)', pt: '(Ver Demo)' },
      linkUrl: 'https://github.com/example/querypulse',
    },
    {
      id: 'proj-2',
      tags: ['backend', 'cloud'],
      title: { en: 'EdgeCache Proxy', pt: 'EdgeCache Proxy' },
      description: {
        en: 'Designed a lightweight HTTP caching proxy in Go supporting stale-while-revalidate and Prometheus metrics, handling 12K req/sec on a single node.',
        pt: 'Projetei um proxy de cache HTTP leve em Go com suporte a stale-while-revalidate e métricas Prometheus, suportando 12 mil req/s em um único nó.',
      },
      linkLabel: { en: '(GitHub)', pt: '(GitHub)' },
      linkUrl: 'https://github.com/example/edgecache',
    },
    {
      id: 'proj-3',
      tags: ['frontend', 'ai'],
      title: { en: 'SnapDocs CLI', pt: 'SnapDocs CLI' },
      description: {
        en: 'Created a TypeScript CLI that generates interactive API documentation from OpenAPI schemas in under 2 seconds.',
        pt: 'Criei uma CLI em TypeScript que gera documentação interativa de API a partir de schemas OpenAPI em menos de 2 segundos.',
      },
    },
  ],
  extraCurriculars: [
    {
      id: 'ext-1',
      text: {
        en: 'Author technical articles on distributed systems and frontend performance on [alexmorgan.dev/blog](https://alexmorgan.dev/blog), read by 15K+ engineers monthly.',
        pt: 'Escrevo artigos técnicos sobre sistemas distribuídos e performance frontend em [alexmorgan.dev/blog](https://alexmorgan.dev/blog), lidos por mais de 15 mil devs por mês.',
      },
    },
    {
      id: 'ext-2',
      text: {
        en: 'Regular contributor to open-source TypeScript developer tooling and local JavaScript meetups.',
        pt: 'Contribuidor frequente de ferramentas open-source em TypeScript e palestrante em meetups locais de JavaScript.',
      },
    },
  ],
  leadership: [
    {
      id: 'lead-1',
      text: {
        en: 'Co-organizer of the Bay Area Web Engineering Meetup (2,500+ members), coordinating monthly technical talks and mock interview workshops.',
        pt: 'Co-organizador da comunidade Web Engineering Meetup (2.500+ membros), coordenando palestras técnicas mensais e workshops de entrevistas.',
      },
    },
  ],
};

export const SAMPLE_VARIANTS: ResumeVariant[] = [
  {
    id: 'cv-fullstack-en',
    name: 'Full-Stack Engineer (EN)',
    language: 'en',
    updatedAt: new Date().toISOString(),
    sectionOrder: [...DEFAULT_SECTION_ORDER],
    visibleSections: {
      objective: true,
      education: true,
      skills: true,
      experience: true,
      projects: true,
      extraCurricular: true,
      leadership: true,
    },
    showPhone: true,
    showLinkedin: true,
    showWebsite: true,
    selectedObjectiveId: 'obj-fullstack',
    customObjective: '',
    selectedEducationIds: ['edu-1'],
    showCourseworkIds: ['edu-1'],
    selectedSkills: [
      { categoryId: 'cat-langs', skillIds: ['sk-ts', 'sk-js', 'sk-py', 'sk-go', 'sk-sql'] },
      {
        categoryId: 'cat-tech',
        skillIds: ['sk-react', 'sk-next', 'sk-node', 'sk-postgres', 'sk-redis', 'sk-docker', 'sk-aws'],
      },
      { categoryId: 'cat-soft', skillIds: ['sk-sysdesign', 'sk-cicd', 'sk-mentor'] },
    ],
    selectedExperiences: [
      // Notice: 3 out of 6 bullets chosen for Acme Cloud!
      { experienceId: 'exp-1', bulletIds: ['b-1-1', 'b-1-2', 'b-1-3'] },
      { experienceId: 'exp-2', bulletIds: ['b-2-1', 'b-2-2', 'b-2-3'] },
    ],
    selectedProjectIds: ['proj-1', 'proj-2'],
    selectedExtraCurricularIds: ['ext-1'],
    selectedLeadershipIds: ['lead-1'],
  },
  {
    id: 'cv-frontend-pt',
    name: 'Frontend Sênior (PT-BR)',
    language: 'pt',
    updatedAt: new Date().toISOString(),
    sectionOrder: ['objective', 'skills', 'experience', 'projects', 'education', 'extraCurricular', 'leadership'],
    visibleSections: {
      objective: true,
      education: true,
      skills: true,
      experience: true,
      projects: true,
      extraCurricular: true,
      leadership: false,
    },
    showPhone: true,
    showLinkedin: true,
    showWebsite: true,
    selectedObjectiveId: 'obj-frontend',
    customObjective: '',
    selectedEducationIds: ['edu-1'],
    showCourseworkIds: [],
    selectedSkills: [
      { categoryId: 'cat-langs', skillIds: ['sk-ts', 'sk-js', 'sk-sql'] },
      { categoryId: 'cat-tech', skillIds: ['sk-react', 'sk-next', 'sk-node', 'sk-graphql', 'sk-docker'] },
      { categoryId: 'cat-soft', skillIds: ['sk-sysdesign', 'sk-agile', 'sk-mentor'] },
    ],
    selectedExperiences: [
      // Frontend-focused bullets selected!
      { experienceId: 'exp-1', bulletIds: ['b-1-2', 'b-1-6', 'b-1-4'] },
      { experienceId: 'exp-2', bulletIds: ['b-2-2', 'b-2-3'] },
    ],
    selectedProjectIds: ['proj-1', 'proj-3'],
    selectedExtraCurricularIds: ['ext-1', 'ext-2'],
    selectedLeadershipIds: [],
  },
];

export function createInitialAppState(): AppState {
  return {
    uiLang: 'en',
    bank: SAMPLE_BANK,
    variants: SAMPLE_VARIANTS,
    activeVariantId: SAMPLE_VARIANTS[0].id,
  };
}
