export type OrganizationKind = "school" | "initiative";

export type Organization = {
  key: string;
  name: string;
  kind: OrganizationKind;
};

export const organizations: Organization[] = [
  { key: "bokakhat-jatiya-bidyalay", name: "Bokakhat Jatiya Bidyalay", kind: "school" },
  { key: "brahmaputra-jatiya-bidyalay", name: "Brahmaputra Jatiya Bidyalay", kind: "school" },
  { key: "mohuramukh-jatiya-bidyalay", name: "Mohuramukh Jatiya Bidyalay", kind: "school" },
  { key: "prayas-computer-education-centre", name: "Prayas Computer Education Centre", kind: "initiative" },
  { key: "prayas-chitrakala-bidyalay", name: "Prayas Bokakhat Chitrakala Bidyalay", kind: "initiative" },
  { key: "prayas-sangeet-kala-academy", name: "Prayas Sangeet Kala Academy", kind: "initiative" },
  { key: "prayas-kabya-kanan", name: "Prayas Kabya Kanan", kind: "initiative" },
  { key: "prayas-publications", name: "Prayas Publications", kind: "initiative" },
  { key: "prayas-book-rally", name: "Prayas Book Rally", kind: "initiative" },
  { key: "amar-pathar", name: "Amar Pathar", kind: "initiative" },
];

export const feeStructureOrganizations = organizations.filter((organization) => !["prayas-publications", "prayas-book-rally", "amar-pathar"].includes(organization.key));

export const admissionClasses = ["Ankur", "Kuhi", "Sopan", "I", "II", "III", "IV", "V", "VI", "VII", "VIII", "IX", "X", "XI", "XII"];
export const computerEducationClasses = ["AI", "Machine Learning", "Web Development", "Cyber Security", "Computer Application"];
export const chitrakalaClasses = ["Motivation-I", "Motivation-II", "Motivation-III", "PP-I", "PP-II", "PP-III", "Diploma-1st Year", "Diploma-2nd Year", "Diploma-3rd Year", "Diploma-4th Year", "Diploma-5th Year", "Condence-1st Year", "Condence-2nd Year"];
export const sangeetClasses = ["PP-I", "PP-II", "Prathama", "Madhyama Part-1", "Madhyama Part-2", "Visharad Part-1", "Visharad Part-2"];
export const sangeetInstruments = ["Tabla", "Vocal", "Violin", "Sattriya"];
export const kabyaKananClasses = ["PP-1", "PP-2", "PP-3", "PRIMARY", "1ST YEAR", "2ND YEAR", "3RD YEAR", "4TH YEAR", "5TH YEAR", "6TH YEAR", "7TH YEAR"];
export const seniorClasses = ["XI", "XII"] as const;
export const feeStreams = ["Science", "Arts", "Commerce"] as const;

export function feeClassesForScope(scope: string) {
  const key = scopeKey(scope);
  if (key === "prayas-computer-education-centre") return computerEducationClasses;
  if (key === "prayas-chitrakala-bidyalay") return chitrakalaClasses;
  if (key === "prayas-sangeet-kala-academy") return sangeetClasses;
  if (key === "prayas-kabya-kanan") return kabyaKananClasses;
  return admissionClasses;
}

export function isSangeetScope(scope: string) {
  return scopeKey(scope) === "prayas-sangeet-kala-academy";
}

export function isSeniorClass(value: string) {
  return seniorClasses.includes(value as (typeof seniorClasses)[number]);
}

export function feeClassName(className: string, stream = "") {
  return isSeniorClass(className) && feeStreams.includes(stream as (typeof feeStreams)[number]) ? `${className}-${stream}` : className;
}

export function isStreamFeeClass(value: string) {
  return /^(XI|XII)-(Science|Arts|Commerce)$/.test(value);
}

export function parseFeeClassName(value: string) {
  const match = value.match(/^(XI|XII)-(Science|Arts|Commerce)$/);
  return match ? { className: match[1], stream: match[2] } : { className: value, stream: "" };
}

export function organizationName(key: string) {
  return organizations.find((organization) => organization.key === key)?.name ?? key;
}

export function scopeKey(value: string) {
  const normalized = value.trim().toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");
  const match = organizations.find((organization) => organization.key === normalized || organization.name.toLowerCase() === value.trim().toLowerCase());
  return match?.key ?? normalized;
}

export function scopeMatches(left: string, right: string) {
  return left === "All" || right === "All" || scopeKey(left) === scopeKey(right);
}
