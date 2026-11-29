import { prisma } from "./db";
import { audit } from "./audit";
import { ApiError } from "./api-error";
import { PROVINCES } from "./constants";

export type Correction = {
  firstName?: string;
  surname?: string;
  province?: string;
  municipality?: string;
  gender?: string;
};

/** Applies a learner's own correction immediately and records which fields changed. */
export async function correctPerson(userId: string, input: Correction) {
  const user = await prisma.user.findUnique({ where: { id: userId } });
  if (!user || user.role !== "LEARNER") throw new ApiError(404, "Profile not found.");
  if (user.erasedAt) throw new ApiError(409, "This profile is already erased.");

  const firstName = input.firstName?.trim().slice(0, 60) || user.firstName || "";
  const surname = input.surname?.trim().slice(0, 60) || user.surname || "";
  if (!firstName || !surname) throw new ApiError(422, "Enter a first name and a surname.");
  const province = input.province?.trim() || user.province || "";
  if (!(PROVINCES as readonly string[]).includes(province)) throw new ApiError(422, "Choose a province from the list.");
  const gender = input.gender === undefined ? user.gender : input.gender;
  if (gender && gender !== "Female" && gender !== "Male") throw new ApiError(422, "Choose Female, Male, or leave gender blank.");
  const municipality = input.municipality === undefined ? user.municipality : input.municipality.trim().slice(0, 80) || null;

  const changed = [
    firstName !== user.firstName ? "firstName" : null,
    surname !== user.surname ? "surname" : null,
    province !== user.province ? "province" : null,
    municipality !== user.municipality ? "municipality" : null,
    (gender || null) !== user.gender ? "gender" : null,
  ].filter((field): field is string => Boolean(field));
  if (changed.length === 0) return { changed };

  await prisma.$transaction(async (tx) => {
    await tx.user.update({
      where: { id: userId },
      data: {
        firstName,
        surname,
        initials: firstName.charAt(0).toUpperCase(),
        name: `${firstName} ${surname.charAt(0).toUpperCase()}.`,
        province,
        municipality,
        gender: gender || null,
      },
    });
    await audit(tx, { actorId: userId, action: "PROFILE_CORRECTED", entityType: "User", entityId: userId, detail: { fields: changed } });
  });
  return { changed };
}
