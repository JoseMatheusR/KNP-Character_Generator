import type { AttributeKey } from "./character";

export interface SkillRoll {
  attribute: AttributeKey;
  bonus?: number;
  /** Rola 2d6 mais o bônus, sem somar o atributo. */
  flat?: boolean;
}

export interface SkillText {
  description: string;
  complete?: string;
  partial?: string;
  failure?: string;
  roll?: SkillRoll;
}

export function formatSkillText(text: SkillText): string {
  return [
    text.description,
    text.complete ? `Sucesso Completo: ${text.complete}` : "",
    text.partial ? `Sucesso Parcial: ${text.partial}` : "",
    text.failure ? `Falha: ${text.failure}` : "",
  ]
    .filter(Boolean)
    .join(" ");
}

function asPlain(record: Record<string, SkillText>): Record<string, string> {
  return Object.fromEntries(Object.entries(record).map(([name, text]) => [name, formatSkillText(text)]));
}

export const ARCHETYPE_SKILLS: Record<string, SkillText> = {
  "Beber, cair e levantar": {
    description:
      "Na primeira vez que chegar a 0 de vida, você não fica caído: levanta-se com 1 de vida, faz uma ação extra de Atacar e Avançar fora do seu turno, marca uma condição à escolha e a rodada segue.",
  },
  "Asa Branca": {
    description:
      "Você é naturalmente mais ardiloso e ágil e recebe a técnica Esconder e prevenir para a ação de Evadir e Observar.",
  },
  Mandacaru: {
    description:
      "Não é afetado por calor, fome, sede e radiação no sertão. Garante 1 de resistência a dano de sangramento e imunidade total a dano elétrico.",
  },
  Kryptônia: {
    description:
      "Recebe +1 nas ações de combate Atacar e Avançar e Defender e Manobrar. Além disso, escolhe mais 1 técnica de qualquer tipo.",
  },
  "Dezessete e setecentos": {
    description:
      "Sempre que um teste usar um atributo base de 0 ou menor, pode rolar novamente 1 dado marcando uma condição negativa.",
  },
  "Cristal quebrado": {
    description:
      "Músculos hipertrofiados garantem resistência (-1) a danos radioativos, mas o preconceito aplica -1 em testes de Harmonia.",
  },
  "Olha pro Céu": {
    description:
      "Uma vez por rodada, pode trocar uma condição marcada por outra do mesmo tipo, respeitando os limites de condições.",
  },
  "Olhar do Artesão": {
    description:
      "Identifica componentes e falhas em dispositivos e implantes cibernéticos. Recebe vantagem para Explorar e Investigar esses itens e +1 ao usá-los.",
  },
  "Performance Impactante": {
    description: "Uma vez por cena, faz um teste de Criatividade para mudar o rumo ou o humor da cena.",
    complete: "Escolha 2 efeitos da lista do arquétipo.",
    partial: "Escolha 1 efeito, mas atrai atenção indesejada.",
    failure: "A arte é mal compreendida, o desafio fica mais difícil e você fica Inseguro.",
    roll: { attribute: "criatividade" },
  },
  "Cavaleiros do Forró": {
    description: "Recebe +1 em qualquer rolagem quando está próximo aos membros da sua gangue ou aos aliados escolhidos.",
  },
};

export const SPECIFIC_SKILLS_TEXT: Record<string, SkillText> = {
  "São amores": {
    description:
      "Teste de Negociar e Persuadir com Foco, em vez de Harmonia, para extrair informações de alvos não agressivos.",
    complete: "Faça 2 perguntas.",
    partial: "Faça 1 pergunta.",
    roll: { attribute: "foco" },
  },
  "Buscar cobertura": {
    description: "Libera a técnica Buscar Cobertura para a ação de Defender e Manobrar.",
  },
  "Saga de um vaqueiro": {
    description: "Permite escolher uma habilidade específica de outro arquétipo, exceto A Aberração.",
  },
  "Mão leve": {
    description: "Recebe +1 ao usar Pilhar e Saquear para roubar itens, e pode usar Criatividade no lugar de Foco.",
    roll: { attribute: "criatividade", bonus: 1 },
  },
  Evasiva: {
    description: "Ao usar Infiltrar e Esconder, marque Insegurança para passar automaticamente no teste.",
  },
  Marotagem: {
    description: "Permite escolher mais uma técnica de Evadir e Observar.",
  },
  "Corpo de ferro": {
    description: "Recebe +1 em testes para levantar peso, quebrar, carregar e segurar objetos pesados.",
  },
  "Alto processamento": {
    description: "Em testes de Evadir e Observar, um sucesso parcial conta como sucesso completo.",
  },
  "Invasão de sistemas": {
    description: "Ganha +2 ao realizar Hackear e Negar Acesso.",
  },
  Sabiá: {
    description: "Recebe +1 ao usar Escapar, e pode utilizar Vontade no teste.",
    roll: { attribute: "vontade", bonus: 1 },
  },
  "Insígnia de Autoridade": {
    description: "Ao dar uma ordem autoritária a um NPC com base na insígnia, role Intimidar com +1.",
    complete: "Os NPCs obedecem e cumprem a ordem.",
    partial: "Os NPCs cumprem de forma medíocre, pedem algo antes ou relatam aos superiores.",
    failure: "A autoridade é ignorada e você fica Desconfortável.",
  },
  "Alimentado pela Raiva": {
    description:
      "Marque Raiva para usar uma técnica adicional ao Atacar e Avançar, mesmo em falha. Enquanto estiver com Raiva, recebe +1 em Intimidar.",
  },
  "Síndrome de Vereador": {
    description: "Recebe +1 em Harmonia, e o limite máximo desse atributo sobe para 4.",
  },
  "Análise de conversa": {
    description: "Ganha +1 em Negociar e Persuadir, Intimidar e Mediar e Convencer.",
  },
  "Perfil Calmo": {
    description: "Uma vez por cena, pode negar uma condição negativa mental.",
  },
  "Voz calma": {
    description: "Uma vez por cena, pode negar uma condição negativa mental.",
  },
  Erro: {
    description: "Pode utilizar Vontade nos testes de ações de Harmonia.",
  },
  "Potencial aprimorado": {
    description: "A resistência a dano radioativo sobe para +2, e você recebe resistência +1 a todos os outros tipos de dano.",
  },
  "Hormônios à flor da pele": {
    description:
      "Marque Raiva para dobrar o dano das técnicas de Atacar e Avançar e usar Golpe Forçado como ação extra uma vez por combate.",
  },
  "Reza Braba": {
    description:
      "Aumenta 1 ponto em Vontade, podendo ultrapassar o limite de 3, e recebe +1 em testes de Resistir ao justificar pela crença.",
  },
  "Ladainha de todas as máquinas": {
    description: "Uma vez por cena, ao usar Guiar e Confortar com uma justificativa ritual.",
    complete: "Remove 1 condição negativa ou de combate, cura 1 PV de um aliado e o deixa Favorecido.",
    partial: "Remove 1 condição e cura 1 PV de um aliado. Em troca, você sofre 1 de dano e ganha 1 condição.",
    failure: "Você ganha a condição Inseguro.",
  },
  "Vontade Irreverente": {
    description: "Pode utilizar Vontade em ações que envolvem Foco.",
  },
  "Ferramenta Improvisada": {
    description: "Pode improvisar um equipamento, arma ou utensílio com um teste de Criatividade, oferecendo vantagem temporária.",
    roll: { attribute: "criatividade" },
  },
  "Ferramenta Auxiliar": {
    description:
      "Em cena calma, dedica um momento para criar uma ferramenta que concede auxílio a si ou a um aliado: +1 na ação, uma ação de combate extra ou remover uma condição.",
  },
  "Obra-Prima": {
    description:
      "Possui uma criação perfeita. Uma vez por cena e próximo a ela, pode anular uma vez cada as condições de Medo, Insegurança e Culpa.",
  },
  "Pichação Subversiva": {
    description: "Em momentos de calma, deixa mensagens codificadas com um teste de Criatividade.",
    complete: "A mensagem impactante traz uma alteração inteiramente benéfica para o futuro da missão.",
    partial: "A mensagem ajuda, mas carrega um ponto negativo.",
    failure: "A mensagem cai no esquecimento sem efeito.",
    roll: { attribute: "criatividade" },
  },
  "Criatividade Focada": {
    description: "Em testes de Foco, soma Criatividade no lugar do atributo original da ação.",
  },
  "Olhar do Esteta": {
    description:
      "Ao entrar em um local importante, pergunta ao mestre o que está fora do lugar e ganha Favorecido no primeiro teste de investigação.",
  },
  "Feira de Mangaio": {
    description: "Uma vez por cena, rola 2d6 para lembrar de um equipamento.",
    complete: "O equipamento é perfeito: +2 na próxima ação, remove Insegurança e você ganha Preparado.",
    partial: "O equipamento é suficiente: +1 na próxima ação.",
    failure: "O equipamento não serve para a ocasião.",
    roll: { attribute: "criatividade", flat: true },
  },
  "Lá Vai o Traque": {
    description: "Teste de Criatividade +1 usando explosivos e distrações.",
    complete:
      "O alvo sofre 1 de dano ou 1 condição de combate (Desconforto, Atordoado, Queimando, Ofuscado ou Ensurdecido) e é forçado a se mover.",
    partial: "A fumaça ou distração funciona, mas prejudica o personagem de alguma forma.",
    failure: "A bombinha falha e você atrai atenção indesejada.",
    roll: { attribute: "criatividade", bonus: 1 },
  },
  Pariceiro: {
    description:
      "Vínculo com um companheiro. Ambos recebem +1 em ações quando próximos e imunidade a Insegurança, mas compartilham condições negativas.",
  },
};

export const COMBAT_TECHNIQUE_TEXT: Record<string, SkillText> = {
  "Assalto Furioso": {
    description:
      "Faça um golpe desequilibrado, mas devastador. Se a Vontade usada no dano for nula ou negativa, o golpe não causa dano.",
    complete: "Inflija dano igual à sua Vontade, já com as penalidades das suas condições, em um inimigo.",
    partial: "Fique Desequilibrado e inflija dano igual à sua Vontade, já com as penalidades das suas condições, em um inimigo.",
    failure: "Fique Desequilibrado.",
  },
  "Ataque na Fraqueza": {
    description: "Golpeie um inimigo em um ponto fraco onde ele já tenha sido ferido.",
    complete: "Um inimigo sofre dano igual ao número de condições que ele possui.",
    partial: "Marque 1 de dano em si mesmo. O inimigo sofre dano igual ao número de condições que ele possui.",
    failure: "Marque 1 de dano em si mesmo.",
  },
  "Golpe Forçado": {
    description: "Golpeie um inimigo com toda a sua força, fazendo-o voar.",
    complete: "Inflija 2 de dano ou uma condição de combate, à sua escolha. O alvo também fica Desequilibrado.",
    partial: "Marque 1 de dano em si mesmo para infligir 2 de dano ou uma condição de combate, à sua escolha.",
    failure: "Marque 1 de dano em si mesmo.",
  },
  Investida: {
    description: "Avance diretamente contra um inimigo para golpeá-lo com toda a força.",
    complete:
      "Feche a distância e engaje um inimigo com quem você não está envolvido. Ele sofre uma condição negativa ou 1 de dano, à escolha dele. Você fica Favorecido no próximo turno.",
    partial:
      "Marque 1 de dano em si mesmo para fechar a distância e engajar um inimigo não envolvido. Ele sofre uma condição ou 1 de dano, à escolha dele. Você fica Favorecido no próximo turno.",
    failure: "Marque 2 de dano em si mesmo.",
  },
  Oportunidade: {
    description: "Aproveite a vantagem contra um inimigo desprevenido.",
    complete: "Inflija Impedido em um inimigo, ou Atordoado em um inimigo Impedido, ou 4 de dano em um inimigo Atordoado.",
    partial:
      "Marque 1 de dano em si mesmo para infligir Impedido, ou Atordoado em um inimigo Impedido, ou 4 de dano em um inimigo Atordoado.",
    failure: "Marque 1 de dano em si mesmo e fique Impedido.",
  },
  "Aguentar o Golpe": {
    description: "Concentre-se e absorva um golpe, preparando-se para agir logo depois do impacto.",
    complete:
      "Se um ataque causou dano em você na última rodada, escolha uma técnica extra de Atacar e Avançar. No próximo turno, use essa técnica e outra que você já tenha.",
    partial:
      "Se um ataque causou dano em você na última rodada, escolha a técnica extra de Atacar e Avançar e use as duas no próximo turno. Você fica Desequilibrado por duas rodadas.",
    failure: "Fique Desequilibrado por uma rodada.",
  },
  "Manter-se Firme": {
    description: "Firme-se e prepare-se para os golpes que se aproximam.",
    complete: "Ganhe Intocado e bloqueie todas as condições de combate infligidas em você até a sua próxima rodada.",
    partial: "Ganhe Intocado.",
    failure: "Nada acontece.",
  },
  Proteger: {
    description: "Proteja um aliado dentro do seu alcance.",
    complete:
      "Intercepte um ataque contra um aliado e tome o dano ou a condição no lugar dele. Se ninguém o atacar neste confronto, os dois ficam Inspirados e Favorecidos.",
    partial:
      "Intercepte um ataque contra o aliado e tome o dano ou a condição no lugar dele. Se ninguém o atacar, os dois ficam Inspirados.",
    failure:
      "Intercepte o ataque e tome o dano ou a condição, mas você fica Impedido e o aliado não pode Atacar e Avançar na vez dele.",
  },
  "Esquiva e Ação": {
    description: "Confie em seus movimentos rápidos para ficar fora dos piores perigos.",
    complete: "Evite 1 de dano, remova uma condição de combate e fique Favorecido.",
    partial: "Remova uma condição de combate e fique Favorecido.",
    failure: "Fique Favorecido.",
  },
  "Avaliação Rápida": {
    description: "Compreenda a situação mais rápido do que o normal.",
    complete:
      "Faça uma pergunta sobre a situação atual. Ganhe uma condição positiva para agir com base na resposta e pode contar o plano a um aliado para deixá-lo Preparado.",
    partial:
      "Faça uma pergunta sobre a situação atual e ganhe uma condição positiva para agir com base na resposta. Não há tempo de contar o plano a um aliado.",
    failure: "Nada acontece.",
  },
  "Sentir o Ambiente": {
    description: "Procure um jeito de remodelar o ambiente para avançar nos inimigos ou defender aliados.",
    complete:
      "No próximo turno, use Investida ou Proteger sem marcar dano ou condição em sucesso parcial ou falha. Você ainda pode fazer uma segunda ação de combate, desde que não seja Evadir e Observar.",
    partial: "No próximo turno, use Investida ou Proteger sem marcar dano ou condição em sucesso parcial ou falha.",
    failure: "Você fica Impedido.",
  },
  "Esconder e prevenir": {
    description: "Aja furtivamente e saia da linha dos inimigos.",
    complete: "Não pode ser alvo de inimigos até o próximo turno. Fique Favorecido e Intocável para a próxima ação.",
    partial: "Sofra 1 de dano para não poder ser alvo até o próximo turno e fique Favorecido.",
    failure: "Marque Medo e sofra 1 de dano para não poder ser alvo até o próximo turno. Fique Favorecido.",
  },
  "Buscar Cobertura": {
    description: "Mova-se para uma cobertura.",
    complete: "O primeiro ataque contra você acerta a cobertura e você fica ileso.",
    partial: "O primeiro ataque acerta a cobertura, mas atinge de raspão.",
    failure: "Você não encontra cobertura e fica Impedido.",
  },
  "Sincronizar Pulso": {
    description: "Ajuste o ritmo cardíaco de um aliado ao seu para estabilizar o estado vital.",
    complete: "O aliado recupera 1 de vida e remove 1 condição de combate.",
    partial: "O aliado recupera 1 de vida. Você fica Impedido.",
    failure: "O aliado sofre 1 de dano e você ganha Culpa.",
  },
  "Estímulo de Sobrevivência": {
    description: "Dê um tapa, um discurso ou uma dose de estimulante para forçar o aliado a continuar.",
    complete: "O aliado recupera 1 de vida e fica Inspirado.",
    partial: "O aliado fica Inspirado.",
    failure: "O aliado fica Atordoado e você fica Inseguro.",
  },
  "Transfusão de Circuito": {
    description: "Conecte-se aos dispositivos cibernéticos do aliado e canalize energia vital e dados.",
    complete: "O aliado recupera 2 de vida e fica Favorecido.",
    partial: "O aliado recupera 1 de vida, superaquece e não pode agir no próximo turno.",
    failure:
      "O aliado não recupera vida e não age no próximo turno. Ele sofre um dano permanente, e você ganha Culpa e Insegurança.",
  },
  "Esquiva e Torção": {
    description: "Técnica antiga. Marque 1 de dano em si mesmo para remover uma de suas condições e ficar Favorecido.",
  },
};

export const ARCHETYPE_SKILL_DESCRIPTIONS = asPlain(ARCHETYPE_SKILLS);
export const SPECIFIC_SKILL_DESCRIPTIONS = asPlain(SPECIFIC_SKILLS_TEXT);
export const COMBAT_TECHNIQUE_DESCRIPTIONS = asPlain(COMBAT_TECHNIQUE_TEXT);
