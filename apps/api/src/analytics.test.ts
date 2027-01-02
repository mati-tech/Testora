import { createHash } from "node:crypto";
import { describe,expect,it,vi } from "vitest";
import request from "supertest";
import type { Pool } from "pg";
import { createApp } from "./app.js";
const token="analytics-session",cookie="testora_session="+token;
const tokenHash=createHash("sha256").update(token).digest("hex");
describe("learner analytics and recommendations",()=>{
 it("requires authentication",async()=>{const query=vi.fn();const response=await request(createApp({database:{query} as unknown as Pool})).get("/api/v1/analytics");expect(response.status).toBe(401);expect(query).not.toHaveBeenCalled();});
 it("summarizes saved skill practice and returns transparent recommendations",async()=>{
  const query=vi.fn(async(sql:string)=>sql.includes("SELECT learner_id FROM learner_sessions")?{rows:[{learner_id:"learner-1"}],rowCount:1}:sql.includes("WITH published AS")?{rows:[
   {skill:"reading",total_lessons:4,completed_lessons:2,attempts:5,correct:2,last_practiced_at:new Date("2027-01-01T10:00:00Z")},
   {skill:"listening",total_lessons:2,completed_lessons:0,attempts:0,correct:0,last_practiced_at:null},
   {skill:"writing",total_lessons:2,completed_lessons:1,attempts:1,correct:1,last_practiced_at:new Date("2027-01-01T11:00:00Z")}
  ],rowCount:3}:{rows:[{day:"2027-01-01",activities:3}],rowCount:1});
  const response=await request(createApp({database:{query} as unknown as Pool})).get("/api/v1/analytics").set("Cookie",cookie);
  expect(response.status).toBe(200);expect(response.body.skills[0].accuracy).toBe(40);
  expect(response.body.recommendations.map((item:{skill:string})=>item.skill)).toContain("reading");
  expect(response.body.recommendations.map((item:{skill:string})=>item.skill)).toContain("listening");
  expect(response.body.activity).toHaveLength(1);expect(response.body.limitations.join(" ")).toContain("not full TOEFL performance");
  expect(query).toHaveBeenCalledWith(expect.stringContaining("token_hash=$1"),[tokenHash]);
 });
 it("does not manufacture accuracy when no answers exist",async()=>{
  const query=vi.fn(async(sql:string)=>sql.includes("SELECT learner_id FROM learner_sessions")?{rows:[{learner_id:"learner-1"}],rowCount:1}:sql.includes("WITH published AS")?{rows:[{skill:"speaking",total_lessons:3,completed_lessons:0,attempts:0,correct:0,last_practiced_at:null}],rowCount:1}:{rows:[],rowCount:0});
  const response=await request(createApp({database:{query} as unknown as Pool})).get("/api/v1/analytics").set("Cookie",cookie);
  expect(response.status).toBe(200);expect(response.body.skills[0].accuracy).toBeNull();
 });
});
