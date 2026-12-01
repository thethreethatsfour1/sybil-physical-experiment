#!/usr/bin/env python3
import json, math, sys
from functools import lru_cache
from itertools import combinations

def load_model(obj):
    return obj["model"] if isinstance(obj, dict) and "model" in obj else obj

def static_ok(model, chosen):
    packs=[p for p in model["packages"] if p["id"] in chosen]
    worlds=model["worlds"]
    for i,a in enumerate(worlds):
        for b in worlds[i+1:]:
            if a["action"]==b["action"]: continue
            if not any(str(p["outcomes"][a["id"]]) != str(p["outcomes"][b["id"]]) for p in packs):
                return False
    return True

def minimum_static(model):
    packs=model["packages"]
    best=None
    for r in range(len(packs)+1):
        for combo in combinations(packs,r):
            cost=sum(p["cost"] for p in combo)
            if best and cost>best["cost"]: continue
            ids={p["id"] for p in combo}
            if static_ok(model,ids):
                row={"ids":[p["id"] for p in combo],"cost":cost,"count":r}
                if best is None or (cost,r)<(best["cost"],best["count"]): best=row
    return best

def adaptive(model, excluded=frozenset()):
    worlds={w["id"]:w for w in model["worlds"]}
    packs={p["id"]:p for p in model["packages"] if p["id"] not in excluded}
    @lru_cache(None)
    def solve(ids, remaining):
        ids=list(ids); remaining=list(remaining)
        actions={worlds[i]["action"] for i in ids}
        if len(actions)==1: return (0.0,0.0,("leaf",next(iter(actions)),tuple(ids)))
        weights=[float(worlds[i].get("p",1)) for i in ids]; total=sum(weights) or len(ids)
        prob={i:w/total for i,w in zip(ids,weights)}
        best=None
        for pid in remaining:
            p=packs[pid]; groups={}
            for wid in ids: groups.setdefault(str(p["outcomes"][wid]),[]).append(wid)
            if len(groups)<=1: continue
            nxt=tuple(sorted(x for x in remaining if x!=pid))
            branches=[]; worst=0; exp=0; ok=True
            for outcome,cids in sorted(groups.items()):
                cw,ce,ct=solve(tuple(sorted(cids)),nxt)
                if math.isinf(cw): ok=False; break
                bp=sum(prob[i] for i in cids); worst=max(worst,cw); exp+=bp*ce
                branches.append((outcome,ct))
            if not ok: continue
            cand=(p["cost"]+worst,p["cost"]+exp,("test",pid,tuple(branches)))
            if best is None or cand[:2]<best[:2]: best=cand
        return best if best else (math.inf,math.inf,("impossible",tuple(ids)))
    return solve(tuple(sorted(worlds)),tuple(sorted(packs)))

def analyse(model):
    s=minimum_static(model); aw,ae,tree=adaptive(model)
    total=sum(p["cost"] for p in model["packages"])
    if s is None:
        return {"proposedCost":total,"minimumStaticCost":None,"staticSavings":None,
                "adaptiveWorstCase":None if math.isinf(aw) else aw,
                "adaptiveExpected":None if math.isinf(ae) else ae,"minimumStaticScope":set()}
    return {"proposedCost":total,"minimumStaticCost":s["cost"],"staticSavings":total-s["cost"],
            "adaptiveWorstCase":None if math.isinf(aw) else aw,
            "adaptiveExpected":None if math.isinf(ae) else ae,"minimumStaticScope":set(s["ids"])}

def main():
    if len(sys.argv)!=2:
        print("usage: python code/verify_scope.py MODEL_OR_CERTIFICATE.json",file=sys.stderr); return 2
    obj=json.load(open(sys.argv[1],encoding="utf-8")); model=load_model(obj); got=analyse(model)
    print(json.dumps({k:(sorted(v) if isinstance(v,set) else v) for k,v in got.items()},indent=2))
    if "result" in obj:
        r=obj["result"]
        checks={
          "proposedCost":r.get("proposedCost")==got["proposedCost"],
          "minimumStaticCost":r.get("minimumStaticCost")==got["minimumStaticCost"],
          "staticSavings":r.get("staticSavings")==got["staticSavings"],
          "adaptiveWorstCase":r.get("adaptiveWorstCase")==got["adaptiveWorstCase"],
          "adaptiveExpected":(
              (r.get("adaptiveExpected") is None and got["adaptiveExpected"] is None)
              or (
                  r.get("adaptiveExpected") is not None
                  and got["adaptiveExpected"] is not None
                  and abs(float(r.get("adaptiveExpected"))-got["adaptiveExpected"])<1e-9
              )
          ),
          "minimumStaticScope":set(r.get("minimumStaticScope",{}).get("ids",[]))==got["minimumStaticScope"],
        }
        print(json.dumps({"certificateChecks":checks,"verified":all(checks.values())},indent=2))
        return 0 if all(checks.values()) else 1
    return 0

if __name__=="__main__": raise SystemExit(main())
