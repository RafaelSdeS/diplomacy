// Passo 106: cada verbo tem sempre o mesmo ícone, em todas as telas. A página /estilo mostra esta
// tabela, e o `verbos.test.ts` cobra dela cada botão do app. Vale o começo mais longo do texto.
import ArrowDownToLine from '@lucide/svelte/icons/arrow-down-to-line';
import ArrowLeft from '@lucide/svelte/icons/arrow-left';
import ArrowLeftRight from '@lucide/svelte/icons/arrow-left-right';
import ArrowRight from '@lucide/svelte/icons/arrow-right';
import ArrowUpDown from '@lucide/svelte/icons/arrow-up-down';
import Award from '@lucide/svelte/icons/award';
import Ban from '@lucide/svelte/icons/ban';
import Bell from '@lucide/svelte/icons/bell';
import BookOpen from '@lucide/svelte/icons/book-open';
import CalendarCheck from '@lucide/svelte/icons/calendar-check';
import CalendarDays from '@lucide/svelte/icons/calendar-days';
import CameraOff from '@lucide/svelte/icons/camera-off';
import Check from '@lucide/svelte/icons/check';
import ChevronDown from '@lucide/svelte/icons/chevron-down';
import ClipboardCheck from '@lucide/svelte/icons/clipboard-check';
import ClipboardList from '@lucide/svelte/icons/clipboard-list';
import Code from '@lucide/svelte/icons/code';
import Copy from '@lucide/svelte/icons/copy';
import Crosshair from '@lucide/svelte/icons/crosshair';
import Dices from '@lucide/svelte/icons/dices';
import Download from '@lucide/svelte/icons/download';
import Ellipsis from '@lucide/svelte/icons/ellipsis';
import Eraser from '@lucide/svelte/icons/eraser';
import Eye from '@lucide/svelte/icons/eye';
import EyeOff from '@lucide/svelte/icons/eye-off';
import FileText from '@lucide/svelte/icons/file-text';
import FileUp from '@lucide/svelte/icons/file-up';
import Flag from '@lucide/svelte/icons/flag';
import FlagOff from '@lucide/svelte/icons/flag-off';
import Gavel from '@lucide/svelte/icons/gavel';
import Hand from '@lucide/svelte/icons/hand';
import History from '@lucide/svelte/icons/history';
import IdCard from '@lucide/svelte/icons/id-card';
import ImageDown from '@lucide/svelte/icons/image-down';
import KeyRound from '@lucide/svelte/icons/key-round';
import ListOrdered from '@lucide/svelte/icons/list-ordered';
import ListPlus from '@lucide/svelte/icons/list-plus';
import LockOpen from '@lucide/svelte/icons/lock-open';
import LogIn from '@lucide/svelte/icons/log-in';
import LogOut from '@lucide/svelte/icons/log-out';
import Mail from '@lucide/svelte/icons/mail';
import Megaphone from '@lucide/svelte/icons/megaphone';
import MessageSquare from '@lucide/svelte/icons/message-square';
import MessagesSquare from '@lucide/svelte/icons/messages-square';
import Mic from '@lucide/svelte/icons/mic';
import Newspaper from '@lucide/svelte/icons/newspaper';
import NotebookPen from '@lucide/svelte/icons/notebook-pen';
import Pause from '@lucide/svelte/icons/pause';
import PenLine from '@lucide/svelte/icons/pen-line';
import Pencil from '@lucide/svelte/icons/pencil';
import PencilLine from '@lucide/svelte/icons/pencil-line';
import Play from '@lucide/svelte/icons/play';
import Plus from '@lucide/svelte/icons/plus';
import Presentation from '@lucide/svelte/icons/presentation';
import Printer from '@lucide/svelte/icons/printer';
import QrCode from '@lucide/svelte/icons/qr-code';
import Reply from '@lucide/svelte/icons/reply';
import RotateCcw from '@lucide/svelte/icons/rotate-ccw';
import Save from '@lucide/svelte/icons/save';
import ScrollText from '@lucide/svelte/icons/scroll-text';
import Send from '@lucide/svelte/icons/send';
import Share2 from '@lucide/svelte/icons/share-2';
import ShieldCheck from '@lucide/svelte/icons/shield-check';
import Signature from '@lucide/svelte/icons/signature';
import Siren from '@lucide/svelte/icons/siren';
import SlidersHorizontal from '@lucide/svelte/icons/sliders-horizontal';
import SpellCheck from '@lucide/svelte/icons/spell-check';
import Trash2 from '@lucide/svelte/icons/trash-2';
import Undo2 from '@lucide/svelte/icons/undo-2';
import UserCheck from '@lucide/svelte/icons/user-check';
import UserPlus from '@lucide/svelte/icons/user-plus';
import Users from '@lucide/svelte/icons/users';
import Vote from '@lucide/svelte/icons/vote';
import X from '@lucide/svelte/icons/x';

type Icone = typeof Check;

/** Ficam só com o texto: sair sem fazer nada, "ver a lista inteira" e o que se marca numa votação. */
export const SO_TEXTO = /^(Cancelar|Fechar|Voltar|Ver tudo|Ver todos.*|Ver todas|Mostrar menos|Passou|Parte|Não é parte)$/;

export const VERBOS: [Icone, string[]][] = [
	// Decidir
	[Check, ['Aceitar', 'Aprovar', 'Reconhecer', 'Em ordem', 'Confirmar', 'Concluir', 'Marcar', 'Aplicar', 'Pronto', 'Estamos prontos', '1 proposta com consenso', 'Cheguei', 'Manter', 'Ficar com']],
	[X, ['Rejeitar', 'Recusar', 'Fora de ordem', 'Limpar']],
	[Vote, ['Votar', 'Votações', 'Iniciar a votação', 'Abrir a votação', 'Abrir votação']],
	[Signature, ['Assinar', 'Retirar a assinatura', 'assinaturas']],
	// Conduzir
	[Gavel, ['Painel', 'Assumir', 'Atuar como mesa', 'Agir pela delegação', 'Mesa assume', 'Levar à fase de ação', 'Conduzir']],
	[Mic, ['Dar a palavra', 'Usar na próxima fala', 'Entrevistas', 'Pedir entrevista']],
	[Hand, ['Levantar placa', 'Baixar placa', 'Baixar todas as placas', 'Placas levantadas', 'Mostrar placa', 'Pontos e moções', 'Registrar pedido de fala', 'Fazer um ponto ou moção']],
	[Play, ['Iniciar', 'Retomar']],
	[Pause, ['Pausar']],
	[FlagOff, ['Encerrar']],
	[ClipboardCheck, ['Chamada', 'Preparar', 'Check-in', 'Registrar']],
	[ClipboardList, ['Pedidos para a mesa', 'Pesquisa']],
	[UserCheck, ['Chegadas']],
	[Siren, ['Lançar', 'Notas de crise']],
	[Dices, ['Sortear', 'Distribuir']],
	// Ir e ver
	[ArrowRight, ['Abrir', 'Acompanhar', 'Ir para', 'Seguir', 'Passar', 'Página da delegação', 'Próxima']],
	[ArrowLeft, ['Voltar']],
	[Eye, ['Ver']],
	[BookOpen, ['Ler']],
	[ChevronDown, ['Mostrar mais']],
	[Ellipsis, ['Mais opções', 'Opções']],
	[SlidersHorizontal, ['Ajustes']],
	[Presentation, ['Telão', 'Abrir o telão', 'Mostrar no telão', 'Voltar o telão à sessão']],
	[CalendarDays, ['Cronograma']],
	[CalendarCheck, ['Definir o último dia']],
	[ListOrdered, ['Agenda']],
	[FileText, ['Texto em debate', 'Documentos', 'Abrir o PDF', 'Abrir o working paper', 'Abrir a resposta do comitê', 'Working paper em debate']],
	[ScrollText, ['Projeto', 'Projetos de resolução', 'Transformar em projeto', 'Abrir o projeto']],
	[Users, ['Criar um bloco ou entrar num', 'Ver os blocos']],
	[Newspaper, ['Meu veículo', 'Edição do dia']],
	[History, ['Atualizações publicadas']],
	[Code, ['Código-fonte']],
	// Escrever e mudar
	[PenLine, ['Escrever', 'Criar e escrever']],
	[Pencil, ['Editar']],
	[PencilLine, ['Mudar o texto']],
	[SpellCheck, ['Corrigir']],
	[NotebookPen, ['Anotar']],
	[Save, ['Salvar', 'Guardar']],
	[Plus, ['Criar', 'Adicionar', 'Acrescentar', 'Novo comitê', 'Outra delegação', 'Pôr na pauta', 'Item', 'Subitem']],
	[ListPlus, ['Propor', 'Incluir', 'Cadastrar', 'Montar']],
	[ArrowDownToLine, ['Pôr no fim', 'Para o fim']],
	[ArrowUpDown, ['Mudar de lugar']],
	[ArrowLeftRight, ['Mudar', 'Trocar']],
	[Crosshair, ['Pôr em foco', 'Tirar do foco', 'Ir para a cláusula em foco']],
	[Eraser, ['Retirar', 'Tirar']],
	[Trash2, ['Apagar', 'Excluir', 'Remover', 'Pedir a exclusão', 'Sim, pedir a exclusão']],
	[Undo2, ['Desfazer', 'Descartar', 'Devolver']],
	[RotateCcw, ['Recomeçar', 'Pedir ajuste']],
	// Comunicar
	[Send, ['Enviar', 'Reenviar', 'Mandar']],
	[Reply, ['Responder']],
	[Megaphone, ['Publicar', 'Chamar', 'Novo aviso', 'Coletiva', 'Sua delegação foi chamada']],
	[MessagesSquare, ['Conversa do bloco']],
	[MessageSquare, ['Comentar', 'Ver o comentário']],
	[UserPlus, ['Convidar']],
	[Mail, ['Receber link']],
	[Share2, ['WhatsApp', 'X']],
	[Flag, ['Denunciar']],
	[Ban, ['Bloquear', 'Revogar']],
	[LockOpen, ['Desbloquear', 'Liberar']],
	[EyeOff, ['Ocultar']],
	[Bell, ['Ativar notificações', 'Desativar notificações']],
	// Entrar, sair e arquivos
	[LogIn, ['Entrar']],
	[LogOut, ['Sair', 'Deixar']],
	[ShieldCheck, ['Confirmar o código', 'Ativar as duas etapas', 'Meus dados', 'Aviso de privacidade']],
	[Download, ['Baixar']],
	[ImageDown, ['Imagem para']],
	[FileUp, ['Importar', 'Enviar o PDF', 'Trocar o PDF', 'Escolher o PDF']],
	[Copy, ['Copiar']],
	[Printer, ['Imprimir']],
	[Award, ['Certificados', 'Emitir certificados']],
	[IdCard, ['Crachás', 'Perdeu o crachá', 'Emitir crachás']],
	[KeyRound, ['Gerar código']],
	[QrCode, ['Ler o QR']],
	[CameraOff, ['Parar a câmera']],
	[Save, ['Dados e arquivo']]
];

/** O ícone do texto de um botão, pelo começo mais longo; undefined quando a tabela não o tem. */
export function iconeDe(texto: string): Icone | undefined {
	let melhor: { n: number; icone: Icone } | undefined;
	for (const [icone, comecos] of VERBOS)
		for (const c of comecos)
			if ((texto === c || (texto.startsWith(c) && !/[\p{L}\d]/u.test(texto[c.length]))) && c.length > (melhor?.n ?? 0)) melhor = { n: c.length, icone };
	return melhor?.icone;
}
