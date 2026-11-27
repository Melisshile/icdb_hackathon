/** Fields a learner may see about a contractor that posted a vacancy. */
export function publicContractor(contractor: { id: string; name: string; cidbGrade: string; province: string } | null | undefined) {
  if (!contractor) return null;
  return { id: contractor.id, name: contractor.name, cidbGrade: contractor.cidbGrade, province: contractor.province };
}

type Named = { id: string; name: string; title?: string | null; code?: string | null };

/** The signed-in person's own record, without other people's contact details. */
export function publicProfile(user: {
  id: string;
  name: string;
  email: string | null;
  phone: string | null;
  role: string;
  learnerType: string | null;
  learnerNumber: string | null;
  discipline: string | null;
  level: string | null;
  qualification: string | null;
  province: string | null;
  municipality: string | null;
  gender: string | null;
  ageBand: string | null;
  eligibilityStatus: string;
  title: string | null;
  firstName: string | null;
  surname: string | null;
  employmentStatus: string | null;
  urbanRural: string | null;
  institutionName: string | null;
  registrationNumber: string | null;
  demoPersona: boolean;
  createdAt: Date;
  mentor: Named | null;
  contractor: { id: string; name: string; cidbGrade: string; province: string } | null;
  partner: Named | null;
  template: { id: string; code: string; name: string } | null;
  institution: Named | null;
  professionalBody: Named | null;
}) {
  return {
    id: user.id,
    name: user.name,
    email: user.email,
    phone: user.phone,
    role: user.role,
    learnerType: user.learnerType,
    learnerNumber: user.learnerNumber,
    discipline: user.discipline,
    level: user.level,
    qualification: user.qualification,
    province: user.province,
    municipality: user.municipality,
    gender: user.gender,
    ageBand: user.ageBand,
    eligibilityStatus: user.eligibilityStatus,
    title: user.title,
    firstName: user.firstName,
    surname: user.surname,
    employmentStatus: user.employmentStatus,
    urbanRural: user.urbanRural,
    institutionName: user.institutionName,
    registrationNumber: user.registrationNumber,
    demoPersona: user.demoPersona,
    createdAt: user.createdAt,
    mentor: user.mentor ? { id: user.mentor.id, name: user.mentor.name, title: user.mentor.title ?? null } : null,
    contractor: publicContractor(user.contractor),
    partner: user.partner ? { id: user.partner.id, name: user.partner.name, code: user.partner.code ?? null } : null,
    template: user.template ? { id: user.template.id, code: user.template.code, name: user.template.name } : null,
    institution: user.institution ? { id: user.institution.id, name: user.institution.name } : null,
    professionalBody: user.professionalBody ? { id: user.professionalBody.id, name: user.professionalBody.name, code: user.professionalBody.code ?? null } : null,
  };
}
