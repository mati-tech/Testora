import cors from "cors";
import express, { type ErrorRequestHandler } from "express";
import helmet from "helmet";
import { z } from "zod";
const envSchema=z.object({NODE_ENV:z.enum(["development","test","production"]).default("development"),WEB_ORIGIN:z.string().url().default("http://localhost:5173")});
export function createApp(){
 const env=envSchema.parse({NODE_ENV:process.env.NODE_ENV,WEB_ORIGIN:process.env.WEB_ORIGIN});
 const app=express(); app.disable("x-powered-by"); app.use(helmet()); app.use(cors({origin:env.WEB_ORIGIN,methods:["GET","POST","OPTIONS"]})); app.use(express.json({limit:"1mb"}));
 app.get("/healthz",(_req,res)=>res.status(200).json({status:"ok",service:"testora-api"}));
 app.get("/readyz",(_req,res)=>{const configured=Boolean(process.env.DATABASE_URL);res.status(configured?200:503).json({status:configured?"configured":"needs_configuration",database:configured?"configured":"not_configured"});});
 app.get("/api/v1/meta",(_req,res)=>res.json({name:"Testora API",version:"0.1.0",scoring:"practice_estimates_only",examContent:"not_yet_published"}));
 app.use((_req,res)=>res.status(404).json({error:{code:"NOT_FOUND",message:"The requested resource was not found."}}));
 const errors:ErrorRequestHandler=(error,_req,res,_next)=>{void _next;if(env.NODE_ENV!=="production")console.error(error);res.status(500).json({error:{code:"INTERNAL_ERROR",message:"An unexpected error occurred."}});}; app.use(errors); return app;
}
