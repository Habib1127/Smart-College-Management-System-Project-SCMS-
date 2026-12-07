import test from "node:test";
import assert from "node:assert/strict";
import { GpaCalculator, type SubjectScoreInput } from "../../frontend/src/types/cms";
import {
  hashPassword,
  verifyPassword,
  signSessionToken,
  verifySessionToken,
} from "../utils/crypto";

test("GpaCalculator assigns NCTB letter grades and grade points accurately", () => {
  assert.equal(GpaCalculator.getGradeAndPoint(80).grade, "A+");
  assert.equal(GpaCalculator.getGradeAndPoint(80).gpa, 5.0);
  assert.equal(GpaCalculator.getGradeAndPoint(72).grade, "A");
  assert.equal(GpaCalculator.getGradeAndPoint(72).gpa, 4.0);
  assert.equal(GpaCalculator.getGradeAndPoint(60).grade, "A-");
  assert.equal(GpaCalculator.getGradeAndPoint(33).grade, "D");
  assert.equal(GpaCalculator.getGradeAndPoint(32).grade, "F");
  assert.equal(GpaCalculator.getGradeAndPoint(32).isPass, false);
});

test("GpaCalculator enforces separate 1/3rd pass marks in Theory, MCQ, and Practical", () => {
  const failedComponent: SubjectScoreInput = {
    theory: 35,
    mcq: 7, // below Math.round(25/3) = 8
    practical: 22,
    theoryMax: 50,
    mcqMax: 25,
    practicalMax: 25,
  };
  const evalFail = GpaCalculator.getGradeAndPoint(64, failedComponent);
  assert.equal(evalFail.isPass, false);
  assert.equal(evalFail.grade, "F");
  assert.equal(evalFail.gpa, 0.0);

  const passedComponent: SubjectScoreInput = {
    ...failedComponent,
    mcq: 9,
  };
  const evalPass = GpaCalculator.getGradeAndPoint(66, passedComponent);
  assert.equal(evalPass.isPass, true);
  assert.equal(evalPass.grade, "A-");
  assert.equal(evalPass.gpa, 3.5);
});

test("GpaCalculator computes 4th-subject bonus correctly capped at GPA 5.00", () => {
  const entries: SubjectScoreInput[] = [
    { theory: 60, mcq: 25, practical: 0, theoryMax: 70, mcqMax: 30, practicalMax: 0 },
    { theory: 70, mcq: 0, practical: 0, theoryMax: 100, mcqMax: 0, practicalMax: 0 }, // 4.0
    { theory: 42, mcq: 20, practical: 23, theoryMax: 50, mcqMax: 25, practicalMax: 25 }, // 5.0
    {
      theory: 45,
      mcq: 22,
      practical: 24,
      theoryMax: 50,
      mcqMax: 25,
      practicalMax: 25,
      isFourthSubject: true, // +3.0 bonus -> total (5+4+5+3)/3 -> capped at 5.00
    },
  ];

  const summary = GpaCalculator.calculateTermGpa(entries);
  assert.equal(summary.gpaWithoutFourth, 4.67);
  assert.equal(summary.bonusPoints, 3);
  assert.equal(summary.gpa, 5.0);
  assert.equal(summary.grade, "A+");
});

test("GpaCalculator computes attendance standing thresholds", () => {
  assert.equal(GpaCalculator.getAttendanceStanding(82).label, "Regular");
  assert.equal(GpaCalculator.getAttendanceStanding(68).label, "Low Attendance");
  assert.equal(GpaCalculator.getAttendanceStanding(52).label, "Critical Shortage");
});

test("Crypto utilities hash/verify scrypt passwords and HMAC session tokens", () => {
  const hash = hashPassword("StrongPass@2026");
  assert.equal(verifyPassword("StrongPass@2026", hash), true);
  assert.equal(verifyPassword("WrongPass@2026", hash), false);

  const token = signSessionToken("adm-super", "admin");
  const payload = verifySessionToken(token);
  assert.ok(payload);
  assert.equal(payload.sub, "adm-super");
  assert.equal(payload.role, "admin");
  assert.equal(verifySessionToken(`${token}tampered`), null);
});
