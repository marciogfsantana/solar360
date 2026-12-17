"""Consulta oficial CKAN ANEEL, tarifas B1 convencionais residenciais comuns.
Não substitui base por resposta vazia/erro. Não usa tarifa vencida.
"""
import json, urllib.request, urllib.parse, datetime, pathlib, decimal, sys, time
from zoneinfo import ZoneInfo
ROOT=pathlib.Path(__file__).resolve().parents[1]
RESOURCE="fcf2906c-7c32-4b9b-a637-054e7a5234f4"
API="https://dadosabertos.aneel.gov.br/api/3/action/datastore_search"
SOURCE="https://dadosabertos.aneel.gov.br/dataset/tarifas-distribuidoras-energia-eletrica"
FILTERS={"DscSubGrupo":"B1","DscBaseTarifaria":"Tarifa de Aplicação","DscModalidadeTarifaria":"Convencional","DscClasse":"Residencial","DscSubClasse":"Residencial","DscDetalhe":"Não se aplica","DscUnidadeTerciaria":"MWh"}
def load_rows():
    out=[];offset=0
    while True:
        url=API+"?"+urllib.parse.urlencode({"resource_id":RESOURCE,"filters":json.dumps(FILTERS,ensure_ascii=False),"sort":"DatInicioVigencia desc","limit":1000,"offset":offset})
        for attempt in range(3):
            try:
                with urllib.request.urlopen(urllib.request.Request(url,headers={"User-Agent":"Solar360/3.2 dados publicos"}),timeout=90) as resp: data=json.load(resp)
                if not data.get("success"): raise ValueError(str(data))
                break
            except Exception:
                if attempt==2: raise
                time.sleep(3*(attempt+1))
        rows=data["result"]["records"];out.extend(rows)
        if len(rows)<1000: return out
        offset+=len(rows)
        if offset>30000: raise RuntimeError("Quantidade inesperada; atualização cancelada.")
def amount(value):
    return decimal.Decimal(str(value).replace(".","").replace(",", "."))/1000
def load_flag(today):
    resource="0591b8f6-fe54-437b-b72b-1aa2efd46e42"
    month=today[:7]+"-01"
    url=API+"?"+urllib.parse.urlencode({"resource_id":resource,"filters":json.dumps({"DatCompetencia":month}),"limit":10})
    try:
        with urllib.request.urlopen(urllib.request.Request(url,headers={"User-Agent":"Solar360/3.4 dados publicos"}),timeout=45) as resp: response=json.load(resp)
        if not response.get("success"):return None
        records=[r for r in response["result"]["records"] if r["DatCompetencia"]==month]
        if len(records)!=1:return None
        r=records[0]; value=amount(r["VlrAdicionalBandeira"])
        if not decimal.Decimal("0")<=value<=decimal.Decimal("1"):return None
        return {"competencia":month,"nome":r["NomBandeiraAcionada"],"adicional":float(value),"dataBase":r["DatGeracaoConjuntoDados"],"fonte":"https://dadosabertos.aneel.gov.br/dataset/bandeiras-tarifarias"}
    except Exception as e:
        print("Bandeira indisponível:", str(e));return None
def build(rows,today):
    current={}
    for r in rows:
        if any(r.get(k)!=v for k,v in FILTERS.items()): continue
        if not r["DatInicioVigencia"]<=today<=r["DatFimVigencia"]: continue
        try:
            te,tusd=amount(r["VlrTE"]),amount(r["VlrTUSD"])
            if te<0 or tusd<0 or not (decimal.Decimal("0.01")<=te+tusd<=10):continue
        except decimal.InvalidOperation:continue
        key=r["SigAgente"]
        if not key or key=="Não Informado":continue
        item={"sigla":key,"cnpj":r["NumCNPJDistribuidora"],"te":float(te),"tusd":float(tusd),"total":float(te+tusd),"inicio":r["DatInicioVigencia"],"fim":r["DatFimVigencia"],"resolucao":r["DscREH"]}
        if key not in current or item["inicio"]>current[key]["inicio"]:current[key]=item
    if len(current)<30:raise RuntimeError("Base insuficiente; não substituir os dados anteriores.")
    mapping=json.loads((ROOT/"data/distribuidoras.json").read_text())
    return {"fonte":SOURCE,"classe":"B1 residencial convencional","dataConsulta":today,"dataBase":max(r["DatGeracaoConjuntoDados"] for r in rows),"ufs":mapping,"tarifas":dict(sorted(current.items()))}
if __name__=="__main__":
    today=datetime.datetime.now(ZoneInfo("America/Sao_Paulo")).date().isoformat()
    rows=load_rows() if len(sys.argv)==1 else json.loads(pathlib.Path(sys.argv[1]).read_text())["result"]["records"]
    result=build(rows,today)
    result["bandeira"]=load_flag(today)
    path=ROOT/"data/tarifas-aneel.js"
    path.write_text("window.SOLAR_TARIFFS = "+json.dumps(result,ensure_ascii=False,indent=2)+";\n",encoding="utf-8")
    print("Tarifas vigentes:",len(result["tarifas"]),"fonte:",result["dataBase"])
