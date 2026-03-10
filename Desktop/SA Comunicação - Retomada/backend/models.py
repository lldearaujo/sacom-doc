from datetime import datetime, date

from sqlalchemy import Column, Integer, String, Float, DateTime, Date, ForeignKey, Text
from sqlalchemy.orm import relationship, Mapped

from .database import Base


class Lead(Base):
    __tablename__ = "leads"

    id: Mapped[int] = Column(Integer, primary_key=True, index=True)
    empresa: Mapped[str | None] = Column(String(255))
    contato: Mapped[str | None] = Column(String(255))
    telefone: Mapped[str | None] = Column(String(100))
    email: Mapped[str | None] = Column(String(255))
    status: Mapped[str | None] = Column(String(50), default="prospeccao")
    score: Mapped[int | None] = Column(Integer, default=0)
    valor_estimado: Mapped[float | None] = Column(Float, default=0.0)
    origem: Mapped[str | None] = Column(String(100))
    observacoes: Mapped[str | None] = Column(Text)
    data: Mapped[datetime] = Column(DateTime, default=datetime.utcnow)


class Cliente(Base):
    __tablename__ = "clientes"

    id: Mapped[int] = Column(Integer, primary_key=True, index=True)
    empresa: Mapped[str | None] = Column(String(255))
    contato: Mapped[str | None] = Column(String(255))
    telefone: Mapped[str | None] = Column(String(100))
    email: Mapped[str | None] = Column(String(255))
    valor_mensal: Mapped[float | None] = Column(Float, default=0.0)
    data_inicio: Mapped[date | None] = Column(Date)
    data_termino: Mapped[date | None] = Column(Date)
    data_cadastro: Mapped[datetime] = Column(DateTime, default=datetime.utcnow)


class Contrato(Base):
    __tablename__ = "contratos"

    id: Mapped[int] = Column(Integer, primary_key=True, index=True)
    cliente: Mapped[str | None] = Column(String(255))
    ponto_midia: Mapped[str | None] = Column(String(255))
    valor_mensal: Mapped[float | None] = Column(Float, default=0.0)
    data_inicio: Mapped[date | None] = Column(Date)
    data_termino: Mapped[date | None] = Column(Date)


class Vaga(Base):
    __tablename__ = "vagas"

    id: Mapped[int] = Column(Integer, primary_key=True, index=True)
    titulo: Mapped[str | None] = Column(String(255))
    area: Mapped[str | None] = Column(String(255))
    localizacao: Mapped[str | None] = Column(String(255))
    tipo_contrato: Mapped[str | None] = Column(String(100))
    faixa_salarial: Mapped[str | None] = Column(String(255))
    status: Mapped[str | None] = Column(String(50), default="aberta")
    descricao: Mapped[str | None] = Column(Text)
    criada_em: Mapped[datetime] = Column(DateTime, default=datetime.utcnow)

    candidatos: Mapped[list["Candidato"]] = relationship(
        "Candidato", back_populates="vaga", cascade="all, delete-orphan"
    )


class Candidato(Base):
    __tablename__ = "candidatos"

    id: Mapped[int] = Column(Integer, primary_key=True, index=True)
    vaga_id: Mapped[int | None] = Column(Integer, ForeignKey("vagas.id", ondelete="SET NULL"))
    nome: Mapped[str | None] = Column(String(255))
    email: Mapped[str | None] = Column(String(255))
    telefone: Mapped[str | None] = Column(String(100))
    origem: Mapped[str | None] = Column(String(100))
    etapa: Mapped[str | None] = Column(String(50), default="triagem")
    observacoes: Mapped[str | None] = Column(Text)
    criado_em: Mapped[datetime] = Column(DateTime, default=datetime.utcnow)
    historico: Mapped[str | None] = Column(Text)  # JSON serializado com eventos de etapa

    vaga: Mapped["Vaga | None"] = relationship("Vaga", back_populates="candidatos")


class ChecklistTemplate(Base):
    """
    Modelo de checklist (estrutura/padrão dos itens).
    Ex.: checklist de prospecção, apresentação, fechamento etc.
    """

    __tablename__ = "checklist_templates"

    id: Mapped[int] = Column(Integer, primary_key=True, index=True)
    tipo: Mapped[str] = Column(String(50), index=True)  # ex.: 'prospeccao', 'apresentacao', 'fechamento'
    nome: Mapped[str] = Column(String(255))
    descricao: Mapped[str | None] = Column(Text)
    itens_json: Mapped[str] = Column(Text)  # JSON com lista de itens na ordem
    ativo: Mapped[bool] = Column(Integer, default=1)  # 1 = ativo, 0 = inativo


class ChecklistExecucao(Base):
    """
    Execução de um checklist para um lead/cliente/contrato específico.
    """

    __tablename__ = "checklist_execucoes"

    id: Mapped[int] = Column(Integer, primary_key=True, index=True)
    template_id: Mapped[int] = Column(Integer, ForeignKey("checklist_templates.id"))
    referencia_tipo: Mapped[str] = Column(String(50), index=True)  # ex.: 'lead', 'cliente', 'contrato'
    referencia_id: Mapped[int] = Column(Integer, index=True)
    itens_marcados_json: Mapped[str] = Column(Text)  # JSON com ids dos itens marcados
    observacoes: Mapped[str | None] = Column(Text)
    responsavel: Mapped[str | None] = Column(String(255))
    criado_em: Mapped[datetime] = Column(DateTime, default=datetime.utcnow)

