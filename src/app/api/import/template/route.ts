import { apiUser, handle } from "@/lib/auth";
import { personUploadTemplate } from "@/lib/forms-xlsx";

/** Official cidb PersonUpload_TemplateV1 layout with drop-down lists and two fictional sample rows. */
export const GET = handle(async () => {
  await apiUser(["ADMIN", "CONTRACTOR", "MENTOR"]);
  const sample = [
    { IDNumber: "0105205123083", Title: "Mr", FirstName: "Lungelo", Surname: "Sample", Initials: "L", DateOfBirth: "20/05/2001", Gender: "Male", Equity: "Black: African", DisabilityStatus: "None", HomeLanguage: "isiZulu", Nationality: "South Africa", CitizenResidenceStatus: "South Africa", EmploymentStatus: "Unemployed", CellPhoneNumber: "0730000101", Email: "lungelo.sample@learner.demo", AddressPreference: "Physical Current Address", PhysicalCurrentAddress1: "Sample street 1", PhysicalCurrentCode: "0826", PhysicalCurrentMunicipality: "Greater Giyani", PhysicalCurrentUrbanRural: "Rural", PhysicalCurrentProvince: "Limpopo " },
    { IDNumber: "0208140234088", Title: "Ms", FirstName: "Naledi", Surname: "Example", Initials: "N", DateOfBirth: "14/08/2002", Gender: "Female", Equity: "Black: African", DisabilityStatus: "None", HomeLanguage: "xiTsonga", Nationality: "South Africa", CitizenResidenceStatus: "South Africa", EmploymentStatus: "Unemployed", CellPhoneNumber: "0730000102", Email: "naledi.example@learner.demo", AddressPreference: "Physical Current Address", PhysicalCurrentAddress1: "Sample street 2", PhysicalCurrentCode: "0826", PhysicalCurrentMunicipality: "Greater Giyani", PhysicalCurrentUrbanRural: "Rural", PhysicalCurrentProvince: "Limpopo " },
  ];
  const buf = await personUploadTemplate(sample);
  return new Response(new Uint8Array(buf), { headers: { "content-type": "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet", "content-disposition": 'attachment; filename="PersonUpload_TemplateV1_sample.xlsx"' } });
});
