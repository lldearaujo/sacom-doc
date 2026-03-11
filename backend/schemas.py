from datetime import datetime, date
from typing import Optional, List

from pydantic import BaseModel, ConfigDict


class LeadBase(BaseModel):
    empresa: Optional[str] = None
    contato: Optional[str] = None
    telefone: Optional[str] = None
    email: Optional[str] = None
    status: Optional[str] = "prospeccao"
    score: Optional[int] = 0
    valorEstimado: Optional[float] = 0.0
    origem: Optional[str] = None
    observacoes: Optional[str] = None


class LeadCreate(LeadBase):
    pass


class LeadUpdate(LeadBase):
    pass


class Lead(LeadBase):
    id: int
    data: datetime

    model_config = ConfigDict(from_attributes=True)


class ClienteBase(BaseModel):
    empresa: Optional[str] = None
    contato: Optional[str] = None
    telefone: Optional[str] = None
    email: Optional[str] = None
    valorMensal: Optional[float] = 0.0
    dataInicio: Optional[date] = None
    dataTermino: Optional[date] = None


class ClienteCreate(ClienteBase):
    pass


class ClienteUpdate(ClienteBase):
    pass


class Cliente(ClienteBase):
    id: int
    dataCadastro: datetime

    model_config = ConfigDict(from_attributes=True)


class ContratoBase(BaseModel):
    cliente: Optional[str] = None
    pontoMidia: Optional[str] = None
    valorMensal: Optional[float] = 0.0
    dataInicio: Optional[date] = None
    dataTermino: Optional[date] = None


class ContratoCreate(ContratoBase):
    pass


class ContratoUpdate(ContratoBase):
    pass


class Contrato(ContratoBase):
    id: int

    model_config = ConfigDict(from_attributes=True)


class VagaBase(BaseModel):
    titulo: Optional[str] = None
    area: Optional[str] = None
    localizacao: Optional[str] = None
    tipoContrato: Optional[str] = None
    faixaSalarial: Optional[str] = None
    status: Optional[str] = "aberta"
    descricao: Optional[str] = None


class VagaCreate(VagaBase):
    pass


class VagaUpdate(VagaBase):
    pass


class Vaga(VagaBase):
    id: int
    criadaEm: datetime

    model_config = ConfigDict(from_attributes=True)


class HistoricoEvento(BaseModel):
    etapa: str
    data: datetime


class CandidatoBase(BaseModel):
    vagaId: Optional[int] = None
    nome: Optional[str] = None
    email: Optional[str] = None
    telefone: Optional[str] = None
    origem: Optional[str] = None
    etapa: Optional[str] = "triagem"
    observacoes: Optional[str] = None


class CandidatoCreate(CandidatoBase):
    historico: Optional[List[HistoricoEvento]] = None


class CandidatoUpdate(CandidatoBase):
    historico: Optional[List[HistoricoEvento]] = None


class Candidato(CandidatoBase):
    id: int
    criadoEm: datetime
    historico: Optional[List[HistoricoEvento]] = None

    model_config = ConfigDict(from_attributes=True)


# =========================
# Checklists
# =========================


class ChecklistItem(BaseModel):
    id: str
    titulo: str
    descricao: Optional[str] = None


class ChecklistTemplateBase(BaseModel):
    tipo: str
    nome: str
    descricao: Optional[str] = None
    itens: List[ChecklistItem]
    ativo: bool = True


class ChecklistTemplateCreate(ChecklistTemplateBase):
    pass


class ChecklistTemplate(ChecklistTemplateBase):
    id: int

    model_config = ConfigDict(from_attributes=True)


class ChecklistExecucaoBase(BaseModel):
    templateId: int
    referenciaTipo: str  # 'lead', 'cliente', 'contrato'
    referenciaId: int
    itensMarcados: List[str]
    observacoes: Optional[str] = None
    responsavel: Optional[str] = None


class ChecklistExecucaoCreate(ChecklistExecucaoBase):
    pass


class ChecklistExecucao(ChecklistExecucaoBase):
    id: int
    criadoEm: datetime

    model_config = ConfigDict(from_attributes=True)

