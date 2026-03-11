from fastapi import FastAPI, Depends, HTTPException, status
from fastapi.middleware.cors import CORSMiddleware
from sqlalchemy.orm import Session
import json
from datetime import datetime

from . import models, schemas
from .database import engine, Base, get_db


app = FastAPI(
    title="SA Comunicação - API",
    description="Backend em Python para o sistema de gestão de vendas",
    version="0.1.0",
)

# Permitir que o front em HTML/JS acesse a API (CORS)
app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],  # em produção, restringir para o domínio correto
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)


# Criar tabelas no banco, se ainda não existirem
Base.metadata.create_all(bind=engine)


@app.get("/health")
def health_check():
    return {"status": "ok"}


@app.get("/")
def root():
    return {"message": "SA Comunicação API em execução"}


# =========================
# Checklists
# =========================


def _seed_default_checklists(db: Session) -> None:
    """
    Garante a existência de um checklist padrão de prospecção,
    baseado no conteúdo do checklist de prospecção atual.
    """
    exists = (
        db.query(models.ChecklistTemplate)
        .filter(
            models.ChecklistTemplate.tipo == "prospeccao",
            models.ChecklistTemplate.ativo == 1,
        )
        .first()
    )
    if exists:
        return

    itens = [
        {"id": "prep-antes-contato", "titulo": "Preparação antes do contato"},
        {"id": "pesquisa-negocio", "titulo": "Pesquisar o negócio do cliente"},
        {"id": "definir-objetivo", "titulo": "Definir objetivo da abordagem"},
        {"id": "roteiro-abertura", "titulo": "Rever roteiro de abertura"},
        {"id": "registro-crm", "titulo": "Registrar informações no sistema"},
    ]

    template = models.ChecklistTemplate(
        tipo="prospeccao",
        nome="Checklist de Prospecção",
        descricao="Checklist operacional para uso durante a prospecção de leads.",
        itens_json=json.dumps(itens, ensure_ascii=False),
        ativo=1,
    )
    db.add(template)
    db.commit()


@app.on_event("startup")
def on_startup():
    # Seed básico de checklists
    db = next(get_db())
    try:
        _seed_default_checklists(db)
    finally:
        db.close()


@app.get("/checklists/modelos", response_model=list[schemas.ChecklistTemplate])
def list_checklist_modelos(tipo: str | None = None, db: Session = Depends(get_db)):
    query = db.query(models.ChecklistTemplate).filter(models.ChecklistTemplate.ativo == 1)
    if tipo:
        query = query.filter(models.ChecklistTemplate.tipo == tipo)
    modelos = query.order_by(models.ChecklistTemplate.id.asc()).all()
    result: list[schemas.ChecklistTemplate] = []
    for m in modelos:
        try:
            itens = json.loads(m.itens_json)
        except Exception:
            itens = []
        result.append(
            schemas.ChecklistTemplate(
                id=m.id,
                tipo=m.tipo,
                nome=m.nome,
                descricao=m.descricao,
                itens=[schemas.ChecklistItem(**i) for i in itens],
                ativo=bool(m.ativo),
            )
        )
    return result


@app.post("/checklists/modelos", response_model=schemas.ChecklistTemplate, status_code=status.HTTP_201_CREATED)
def create_checklist_modelo(payload: schemas.ChecklistTemplateCreate, db: Session = Depends(get_db)):
    itens_json = json.dumps([i.model_dump() for i in payload.itens], ensure_ascii=False)
    modelo = models.ChecklistTemplate(
        tipo=payload.tipo,
        nome=payload.nome,
        descricao=payload.descricao,
        itens_json=itens_json,
        ativo=1 if payload.ativo else 0,
    )
    db.add(modelo)
    db.commit()
    db.refresh(modelo)
    return schemas.ChecklistTemplate(
        id=modelo.id,
        tipo=modelo.tipo,
        nome=modelo.nome,
        descricao=modelo.descricao,
        itens=[schemas.ChecklistItem(**i) for i in payload.itens],
        ativo=bool(modelo.ativo),
    )


@app.get("/checklists/execucoes", response_model=list[schemas.ChecklistExecucao])
def list_checklist_execucoes(
    referenciaTipo: str,
    referenciaId: int,
    db: Session = Depends(get_db),
):
    execucoes = (
        db.query(models.ChecklistExecucao)
        .filter(
            models.ChecklistExecucao.referencia_tipo == referenciaTipo,
            models.ChecklistExecucao.referencia_id == referenciaId,
        )
        .order_by(models.ChecklistExecucao.criado_em.desc())
        .all()
    )
    result: list[schemas.ChecklistExecucao] = []
    for e in execucoes:
        try:
            itens_marcados = json.loads(e.itens_marcados_json)
        except Exception:
            itens_marcados = []
        result.append(
            schemas.ChecklistExecucao(
                id=e.id,
                templateId=e.template_id,
                referenciaTipo=e.referencia_tipo,
                referenciaId=e.referencia_id,
                itensMarcados=itens_marcados,
                observacoes=e.observacoes,
                responsavel=e.responsavel,
                criadoEm=e.criado_em,
            )
        )
    return result


@app.post("/checklists/execucoes", response_model=schemas.ChecklistExecucao, status_code=status.HTTP_201_CREATED)
def create_checklist_execucao(
    payload: schemas.ChecklistExecucaoCreate,
    db: Session = Depends(get_db),
):
    # validar template
    template = (
        db.query(models.ChecklistTemplate)
        .filter(models.ChecklistTemplate.id == payload.templateId)
        .first()
    )
    if not template:
        raise HTTPException(status_code=404, detail="Checklist template não encontrado")

    itens_marcados_json = json.dumps(payload.itensMarcados, ensure_ascii=False)

    execucao = models.ChecklistExecucao(
        template_id=payload.templateId,
        referencia_tipo=payload.referenciaTipo,
        referencia_id=payload.referenciaId,
        itens_marcados_json=itens_marcados_json,
        observacoes=payload.observacoes,
        responsavel=payload.responsavel,
        criado_em=datetime.utcnow(),
    )
    db.add(execucao)
    db.commit()
    db.refresh(execucao)

    return schemas.ChecklistExecucao(
        id=execucao.id,
        templateId=execucao.template_id,
        referenciaTipo=execucao.referencia_tipo,
        referenciaId=execucao.referencia_id,
        itensMarcados=payload.itensMarcados,
        observacoes=execucao.observacoes,
        responsavel=execucao.responsavel,
        criadoEm=execucao.criado_em,
    )


#
# Leads
#
@app.get("/leads", response_model=list[schemas.Lead])
def list_leads(db: Session = Depends(get_db)):
    leads = db.query(models.Lead).order_by(models.Lead.data.desc()).all()
    return [
        schemas.Lead(
            id=lead.id,
            empresa=lead.empresa,
            contato=lead.contato,
            telefone=lead.telefone,
            email=lead.email,
            status=lead.status,
            score=lead.score,
            valorEstimado=lead.valor_estimado,
            origem=lead.origem,
            observacoes=lead.observacoes,
            data=lead.data,
        )
        for lead in leads
    ]


@app.post("/leads", response_model=schemas.Lead, status_code=status.HTTP_201_CREATED)
def create_lead(payload: schemas.LeadCreate, db: Session = Depends(get_db)):
    lead = models.Lead(
        empresa=payload.empresa,
        contato=payload.contato,
        telefone=payload.telefone,
        email=payload.email,
        status=payload.status,
        score=payload.score or 0,
        valor_estimado=payload.valorEstimado or 0.0,
        origem=payload.origem,
        observacoes=payload.observacoes,
        data=datetime.utcnow(),
    )
    db.add(lead)
    db.commit()
    db.refresh(lead)
    return schemas.Lead(
        id=lead.id,
        empresa=lead.empresa,
        contato=lead.contato,
        telefone=lead.telefone,
        email=lead.email,
        status=lead.status,
        score=lead.score,
        valorEstimado=lead.valor_estimado,
        origem=lead.origem,
        observacoes=lead.observacoes,
        data=lead.data,
    )


@app.put("/leads/{lead_id}", response_model=schemas.Lead)
def update_lead(lead_id: int, payload: schemas.LeadUpdate, db: Session = Depends(get_db)):
    lead = db.query(models.Lead).filter(models.Lead.id == lead_id).first()
    if not lead:
        raise HTTPException(status_code=404, detail="Lead não encontrado")

    for field, value in payload.model_dump(exclude_unset=True).items():
        if field == "valorEstimado":
            setattr(lead, "valor_estimado", value)
        else:
            setattr(lead, field, value)

    db.commit()
    db.refresh(lead)
    return schemas.Lead(
        id=lead.id,
        empresa=lead.empresa,
        contato=lead.contato,
        telefone=lead.telefone,
        email=lead.email,
        status=lead.status,
        score=lead.score,
        valorEstimado=lead.valor_estimado,
        origem=lead.origem,
        observacoes=lead.observacoes,
        data=lead.data,
    )


@app.delete("/leads/{lead_id}", status_code=status.HTTP_204_NO_CONTENT)
def delete_lead(lead_id: int, db: Session = Depends(get_db)):
    lead = db.query(models.Lead).filter(models.Lead.id == lead_id).first()
    if not lead:
        raise HTTPException(status_code=404, detail="Lead não encontrado")
    db.delete(lead)
    db.commit()
    return None


#
# Clientes
#
@app.get("/clientes", response_model=list[schemas.Cliente])
def list_clientes(db: Session = Depends(get_db)):
    clientes = db.query(models.Cliente).order_by(models.Cliente.data_cadastro.desc()).all()
    return [
        schemas.Cliente(
            id=c.id,
            empresa=c.empresa,
            contato=c.contato,
            telefone=c.telefone,
            email=c.email,
            valorMensal=c.valor_mensal,
            dataInicio=c.data_inicio,
            dataTermino=c.data_termino,
            dataCadastro=c.data_cadastro,
        )
        for c in clientes
    ]


@app.post("/clientes", response_model=schemas.Cliente, status_code=status.HTTP_201_CREATED)
def create_cliente(payload: schemas.ClienteCreate, db: Session = Depends(get_db)):
    cliente = models.Cliente(
        empresa=payload.empresa,
        contato=payload.contato,
        telefone=payload.telefone,
        email=payload.email,
        valor_mensal=payload.valorMensal or 0.0,
        data_inicio=payload.dataInicio,
        data_termino=payload.dataTermino,
        data_cadastro=datetime.utcnow(),
    )
    db.add(cliente)
    db.commit()
    db.refresh(cliente)
    return schemas.Cliente(
        id=cliente.id,
        empresa=cliente.empresa,
        contato=cliente.contato,
        telefone=cliente.telefone,
        email=cliente.email,
        valorMensal=cliente.valor_mensal,
        dataInicio=cliente.data_inicio,
        dataTermino=cliente.data_termino,
        dataCadastro=cliente.data_cadastro,
    )


@app.put("/clientes/{cliente_id}", response_model=schemas.Cliente)
def update_cliente(cliente_id: int, payload: schemas.ClienteUpdate, db: Session = Depends(get_db)):
    cliente = db.query(models.Cliente).filter(models.Cliente.id == cliente_id).first()
    if not cliente:
        raise HTTPException(status_code=404, detail="Cliente não encontrado")

    data = payload.model_dump(exclude_unset=True)
    if "valorMensal" in data:
        cliente.valor_mensal = data.pop("valorMensal")
    if "dataInicio" in data:
        cliente.data_inicio = data.pop("dataInicio")
    if "dataTermino" in data:
        cliente.data_termino = data.pop("dataTermino")
    for field, value in data.items():
        setattr(cliente, field, value)

    db.commit()
    db.refresh(cliente)
    return schemas.Cliente(
        id=cliente.id,
        empresa=cliente.empresa,
        contato=cliente.contato,
        telefone=cliente.telefone,
        email=cliente.email,
        valorMensal=cliente.valor_mensal,
        dataInicio=cliente.data_inicio,
        dataTermino=cliente.data_termino,
        dataCadastro=cliente.data_cadastro,
    )


@app.delete("/clientes/{cliente_id}", status_code=status.HTTP_204_NO_CONTENT)
def delete_cliente(cliente_id: int, db: Session = Depends(get_db)):
    cliente = db.query(models.Cliente).filter(models.Cliente.id == cliente_id).first()
    if not cliente:
        raise HTTPException(status_code=404, detail="Cliente não encontrado")
    db.delete(cliente)
    db.commit()
    return None


#
# Contratos
#
@app.get("/contratos", response_model=list[schemas.Contrato])
def list_contratos(db: Session = Depends(get_db)):
    contratos = db.query(models.Contrato).order_by(models.Contrato.data_inicio.desc()).all()
    return [
        schemas.Contrato(
            id=c.id,
            cliente=c.cliente,
            pontoMidia=c.ponto_midia,
            valorMensal=c.valor_mensal,
            dataInicio=c.data_inicio,
            dataTermino=c.data_termino,
        )
        for c in contratos
    ]


@app.post("/contratos", response_model=schemas.Contrato, status_code=status.HTTP_201_CREATED)
def create_contrato(payload: schemas.ContratoCreate, db: Session = Depends(get_db)):
    contrato = models.Contrato(
        cliente=payload.cliente,
        ponto_midia=payload.pontoMidia,
        valor_mensal=payload.valorMensal or 0.0,
        data_inicio=payload.dataInicio,
        data_termino=payload.dataTermino,
    )
    db.add(contrato)
    db.commit()
    db.refresh(contrato)
    return schemas.Contrato(
        id=contrato.id,
        cliente=contrato.cliente,
        pontoMidia=contrato.ponto_midia,
        valorMensal=contrato.valor_mensal,
        dataInicio=contrato.data_inicio,
        dataTermino=contrato.data_termino,
    )


@app.put("/contratos/{contrato_id}", response_model=schemas.Contrato)
def update_contrato(contrato_id: int, payload: schemas.ContratoUpdate, db: Session = Depends(get_db)):
    contrato = db.query(models.Contrato).filter(models.Contrato.id == contrato_id).first()
    if not contrato:
        raise HTTPException(status_code=404, detail="Contrato não encontrado")

    data = payload.model_dump(exclude_unset=True)
    if "pontoMidia" in data:
        contrato.ponto_midia = data.pop("pontoMidia")
    if "valorMensal" in data:
        contrato.valor_mensal = data.pop("valorMensal")
    if "dataInicio" in data:
        contrato.data_inicio = data.pop("dataInicio")
    if "dataTermino" in data:
        contrato.data_termino = data.pop("dataTermino")
    for field, value in data.items():
        setattr(contrato, field, value)

    db.commit()
    db.refresh(contrato)
    return schemas.Contrato(
        id=contrato.id,
        cliente=contrato.cliente,
        pontoMidia=contrato.ponto_midia,
        valorMensal=contrato.valor_mensal,
        dataInicio=contrato.data_inicio,
        dataTermino=contrato.data_termino,
    )


@app.delete("/contratos/{contrato_id}", status_code=status.HTTP_204_NO_CONTENT)
def delete_contrato(contrato_id: int, db: Session = Depends(get_db)):
    contrato = db.query(models.Contrato).filter(models.Contrato.id == contrato_id).first()
    if not contrato:
        raise HTTPException(status_code=404, detail="Contrato não encontrado")
    db.delete(contrato)
    db.commit()
    return None


#
# Vagas e Candidatos (RH)
#
@app.get("/vagas", response_model=list[schemas.Vaga])
def list_vagas(db: Session = Depends(get_db)):
    vagas = db.query(models.Vaga).order_by(models.Vaga.criada_em.desc()).all()
    return [
        schemas.Vaga(
            id=v.id,
            titulo=v.titulo,
            area=v.area,
            localizacao=v.localizacao,
            tipoContrato=v.tipo_contrato,
            faixaSalarial=v.faixa_salarial,
            status=v.status,
            descricao=v.descricao,
            criadaEm=v.criada_em,
        )
        for v in vagas
    ]


@app.post("/vagas", response_model=schemas.Vaga, status_code=status.HTTP_201_CREATED)
def create_vaga(payload: schemas.VagaCreate, db: Session = Depends(get_db)):
    vaga = models.Vaga(
        titulo=payload.titulo,
        area=payload.area,
        localizacao=payload.localizacao,
        tipo_contrato=payload.tipoContrato,
        faixa_salarial=payload.faixaSalarial,
        status=payload.status or "aberta",
        descricao=payload.descricao,
        criada_em=datetime.utcnow(),
    )
    db.add(vaga)
    db.commit()
    db.refresh(vaga)
    return schemas.Vaga(
        id=vaga.id,
        titulo=vaga.titulo,
        area=vaga.area,
        localizacao=vaga.localizacao,
        tipoContrato=vaga.tipo_contrato,
        faixaSalarial=vaga.faixa_salarial,
        status=vaga.status,
        descricao=vaga.descricao,
        criadaEm=vaga.criada_em,
    )


@app.put("/vagas/{vaga_id}", response_model=schemas.Vaga)
def update_vaga(vaga_id: int, payload: schemas.VagaUpdate, db: Session = Depends(get_db)):
    vaga = db.query(models.Vaga).filter(models.Vaga.id == vaga_id).first()
    if not vaga:
        raise HTTPException(status_code=404, detail="Vaga não encontrada")

    data = payload.model_dump(exclude_unset=True)
    if "tipoContrato" in data:
        vaga.tipo_contrato = data.pop("tipoContrato")
    if "faixaSalarial" in data:
        vaga.faixa_salarial = data.pop("faixaSalarial")
    for field, value in data.items():
        setattr(vaga, field, value)

    db.commit()
    db.refresh(vaga)
    return schemas.Vaga(
        id=vaga.id,
        titulo=vaga.titulo,
        area=vaga.area,
        localizacao=vaga.localizacao,
        tipoContrato=vaga.tipo_contrato,
        faixaSalarial=vaga.faixa_salarial,
        status=vaga.status,
        descricao=vaga.descricao,
        criadaEm=vaga.criada_em,
    )


@app.delete("/vagas/{vaga_id}", status_code=status.HTTP_204_NO_CONTENT)
def delete_vaga(vaga_id: int, db: Session = Depends(get_db)):
    vaga = db.query(models.Vaga).filter(models.Vaga.id == vaga_id).first()
    if not vaga:
        raise HTTPException(status_code=404, detail="Vaga não encontrada")
    db.delete(vaga)
    db.commit()
    return None


@app.get("/candidatos", response_model=list[schemas.Candidato])
def list_candidatos(db: Session = Depends(get_db)):
    candidatos = db.query(models.Candidato).order_by(models.Candidato.criado_em.desc()).all()
    result: list[schemas.Candidato] = []
    for c in candidatos:
        historico_list = None
        if c.historico:
            try:
                raw = json.loads(c.historico)
                historico_list = [schemas.HistoricoEvento(**item) for item in raw]
            except Exception:
                historico_list = None
        result.append(
            schemas.Candidato(
                id=c.id,
                vagaId=c.vaga_id,
                nome=c.nome,
                email=c.email,
                telefone=c.telefone,
                origem=c.origem,
                etapa=c.etapa,
                observacoes=c.observacoes,
                criadoEm=c.criado_em,
                historico=historico_list,
            )
        )
    return result


@app.post("/candidatos", response_model=schemas.Candidato, status_code=status.HTTP_201_CREATED)
def create_candidato(payload: schemas.CandidatoCreate, db: Session = Depends(get_db)):
    agora = datetime.utcnow()
    historico_list = payload.historico or [
        schemas.HistoricoEvento(etapa=payload.etapa or "triagem", data=agora)
    ]
    historico_json = json.dumps([h.model_dump() for h in historico_list], default=str)

    candidato = models.Candidato(
        vaga_id=payload.vagaId,
        nome=payload.nome,
        email=payload.email,
        telefone=payload.telefone,
        origem=payload.origem,
        etapa=payload.etapa or "triagem",
        observacoes=payload.observacoes,
        criado_em=agora,
        historico=historico_json,
    )
    db.add(candidato)
    db.commit()
    db.refresh(candidato)

    return schemas.Candidato(
        id=candidato.id,
        vagaId=candidato.vaga_id,
        nome=candidato.nome,
        email=candidato.email,
        telefone=candidato.telefone,
        origem=candidato.origem,
        etapa=candidato.etapa,
        observacoes=candidato.observacoes,
        criadoEm=candidato.criado_em,
        historico=historico_list,
    )


@app.put("/candidatos/{candidato_id}", response_model=schemas.Candidato)
def update_candidato(
    candidato_id: int, payload: schemas.CandidatoUpdate, db: Session = Depends(get_db)
):
    candidato = db.query(models.Candidato).filter(models.Candidato.id == candidato_id).first()
    if not candidato:
        raise HTTPException(status_code=404, detail="Candidato não encontrado")

    data = payload.model_dump(exclude_unset=True)
    if "vagaId" in data:
        candidato.vaga_id = data.pop("vagaId")
    historico_list = None
    if "historico" in data and data["historico"] is not None:
        historico_list = [schemas.HistoricoEvento(**h) for h in data.pop("historico")]
        candidato.historico = json.dumps([h.model_dump() for h in historico_list], default=str)

    for field, value in data.items():
        setattr(candidato, field, value)

    db.commit()
    db.refresh(candidato)

    if historico_list is None and candidato.historico:
        try:
            raw = json.loads(candidato.historico)
            historico_list = [schemas.HistoricoEvento(**item) for item in raw]
        except Exception:
            historico_list = None

    return schemas.Candidato(
        id=candidato.id,
        vagaId=candidato.vaga_id,
        nome=candidato.nome,
        email=candidato.email,
        telefone=candidato.telefone,
        origem=candidato.origem,
        etapa=candidato.etapa,
        observacoes=candidato.observacoes,
        criadoEm=candidato.criado_em,
        historico=historico_list,
    )


@app.delete("/candidatos/{candidato_id}", status_code=status.HTTP_204_NO_CONTENT)
def delete_candidato(candidato_id: int, db: Session = Depends(get_db)):
    candidato = db.query(models.Candidato).filter(models.Candidato.id == candidato_id).first()
    if not candidato:
        raise HTTPException(status_code=404, detail="Candidato não encontrado")
    db.delete(candidato)
    db.commit()
    return None


