import {describe,expect,it,vi} from "vitest";
import request from "supertest";
import type {Pool} from "pg";
import {createApp} from "./app.js";
describe("curriculum API",()=>{
 it("returns unavailable without a database",async()=>{const r=await request(createApp({database:null})).get("/api/v1/curriculum");expect(r.status).toBe(503);});
 it("lists published modules",async()=>{const query=vi.fn(async()=>({rows:[{slug:"reading",title:"Reading",skill:"reading",description:"Read carefully",lesson_count:2}],rowCount:1}));const database={query} as unknown as Pool;const r=await request(createApp({database})).get("/api/v1/curriculum");expect(r.status).toBe(200);expect(r.body.curriculumVersion).toBe("2027.1");});
 it("validates module slugs before querying",async()=>{const query=vi.fn();const database={query} as unknown as Pool;const r=await request(createApp({database})).get("/api/v1/curriculum/INVALID!/lessons");expect(r.status).toBe(400);expect(query).not.toHaveBeenCalled();});
});
