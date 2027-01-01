import {afterEach,describe,expect,it} from "vitest";
import request from "supertest";
import {createApp} from "./app.js";
describe("Testora API",()=>{
 afterEach(()=>{delete process.env.WEB_ORIGIN;delete process.env.NODE_ENV;});
 it("serves health without database credentials",async()=>{const r=await request(createApp()).get("/healthz");expect(r.status).toBe(200);expect(r.body).toEqual({status:"ok",service:"testora-api"});});
 it("labels scores as unofficial practice estimates",async()=>{const r=await request(createApp()).get("/api/v1/meta");expect(r.body.scoring).toBe("practice_estimates_only");});
 it("returns a structured 404",async()=>{const r=await request(createApp()).get("/missing");expect(r.status).toBe(404);expect(r.body.error.code).toBe("NOT_FOUND");});
});
