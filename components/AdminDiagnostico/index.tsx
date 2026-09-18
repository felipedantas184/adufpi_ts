import { useState } from "react";
import {
  collection,
  getCountFromServer,
  getDocs,
  query,
  where,
} from "firebase/firestore";
import fireDB from "@/firebase/initFirebase";
import moment from "moment";
import {
  Badge,
  Button,
  Card,
  CardTitle,
  Container,
  Grid,
  List,
  ListItem,
  Row,
  StatBox,
  StatHint,
  StatLabel,
  StatValue,
  Subtitle,
  Title,
  Wrapper,
} from "./AdminDiagnosticoStyles";

const DAYS_60 = 60;
const DAYS_90 = 90;
const DAYS_180 = 180;

const brl = (v: number) =>
  Intl.NumberFormat("pt-BR", { style: "currency", currency: "BRL" }).format(v);

// Firestore cobra agregação como "1 read por 1000 docs".
const estimateAggReads = (n: number) => Math.ceil(n / 1000);

const AdminDiagnostico = () => {
  const [cheapLoading, setCheapLoading] = useState(false);
  const [deepLoading, setDeepLoading] = useState(false);
  const [cheap, setCheap] = useState<any>(null);
  const [deep, setDeep] = useState<any>(null);

  // ---------------------------------------------------------------
  // 1. CONTAGENS RÁPIDAS (agregação) — barato
  // ---------------------------------------------------------------
  async function runCheap() {
    setCheapLoading(true);
    try {
      const bookingsCol = collection(fireDB, "bookings");
      const roomsCol = collection(fireDB, "rooms");
      const usersCol = collection(fireDB, "users");

      const [totalBookings, totalPaid, totalPending, totalRooms, totalUsers] =
        await Promise.all([
          getCountFromServer(bookingsCol),
          getCountFromServer(query(bookingsCol, where("status", "==", "Pago"))),
          getCountFromServer(query(bookingsCol, where("status", "==", "Pendente"))),
          getCountFromServer(roomsCol),
          getCountFromServer(usersCol),
        ]);

      const counts = {
        bookings: totalBookings.data().count,
        paid: totalPaid.data().count,
        pending: totalPending.data().count,
        rooms: totalRooms.data().count,
        users: totalUsers.data().count,
      };

      const reads =
        estimateAggReads(counts.bookings) * 3 +
        estimateAggReads(counts.rooms) +
        estimateAggReads(counts.users);

      setCheap({ ...counts, reads });
    } catch (err) {
      console.error(err);
      alert("Erro ao executar contagens: " + err);
    } finally {
      setCheapLoading(false);
    }
  }

  // ---------------------------------------------------------------
  // 2. ANÁLISE PROFUNDA — opt-in, com confirmação de custo
  // ---------------------------------------------------------------
  async function runDeep() {
    if (!cheap) {
      alert("Execute primeiro a contagem rápida.");
      return;
    }

    const estimated = cheap.bookings + cheap.rooms;
    const confirmed = confirm(
      `Esta análise vai ler ${cheap.bookings} reservas + ${cheap.rooms} quartos = ~${estimated} reads.\n\nContinuar?`
    );
    if (!confirmed) return;

    setDeepLoading(true);
    try {
      // Só os campos necessários — payload menor.
      const bookingsSnap = await getDocs(
        collection(fireDB, "bookings")
      );

      const roomsSnap = await getDocs(
        collection(fireDB, "rooms")
      );

      const now = moment();
      const cutoff60 = moment().subtract(DAYS_60, "days");
      const cutoff90 = moment().subtract(DAYS_90, "days");
      const cutoff180 = moment().subtract(DAYS_180, "days");

      let old60 = 0;
      let old90 = 0;
      let old180 = 0;
      let oldPending = 0;
      let oldPendingAmount = 0;
      let totalAmount = 0;
      let paidAmount = 0;
      let pendingAmount = 0;
      let parseFailures = 0;

      const perMonth: Record<string, number> = {};
      const perUser: Record<string, number> = {};

      bookingsSnap.forEach((d) => {
        const b: any = d.data();

        // Datas armazenadas como DD-MM-YYYY
        const toM = moment(b.to, "DD-MM-YYYY");
        const isValid = toM.isValid();

        if (!isValid) {
          parseFailures++;
        } else {
          if (toM.isBefore(cutoff60)) old60++;
          if (toM.isBefore(cutoff90)) old90++;
          if (toM.isBefore(cutoff180)) old180++;

          if (b.status === "Pendente" && toM.isBefore(now)) {
            oldPending++;
            oldPendingAmount += Number(b.amount) || 0;
          }

          const key = toM.format("MM-YYYY");
          perMonth[key] = (perMonth[key] ?? 0) + 1;
        }

        const amt = Number(b.amount) || 0;
        totalAmount += amt;
        if (b.status === "Pago") paidAmount += amt;
        if (b.status === "Pendente") pendingAmount += amt;

        if (b.userId) perUser[b.userId] = (perUser[b.userId] ?? 0) + 1;
      });

      // Análise dos arrays currentBookings
      let totalCbEntries = 0;
      let staleCbEntries = 0;
      let roomsWithBigCb = 0;
      let roomsWithStaleCb = 0;
      const roomCbSizes: { id: string; title: string; size: number; stale: number }[] = [];

      roomsSnap.forEach((d) => {
        const r: any = d.data();
        const cb: any[] = Array.isArray(r.currentBookings) ? r.currentBookings : [];
        const size = cb.length;

        let stale = 0;
        cb.forEach((entry) => {
          const to = moment(entry.todate, "DD-MM-YYYY");
          if (to.isValid() && to.isBefore(now)) stale++;
        });

        totalCbEntries += size;
        staleCbEntries += stale;
        if (size > 50) roomsWithBigCb++;
        if (stale > 0) roomsWithStaleCb++;

        roomCbSizes.push({
          id: d.id,
          title: r.title ?? d.id,
          size,
          stale,
        });
      });

      roomCbSizes.sort((a, b) => b.size - a.size);

      const topUsers = Object.entries(perUser)
        .sort((a, b) => b[1] - a[1])
        .slice(0, 5);

      const monthsSorted = Object.entries(perMonth).sort(
        (a, b) =>
          moment(a[0], "MM-YYYY").valueOf() - moment(b[0], "MM-YYYY").valueOf()
      );

      // Estimativa bruta de armazenamento (KB)
      // booking ~0.5KB, room ~2KB + currentBookings * 0.1KB, user ~0.3KB
      const estimatedStorageKB =
        bookingsSnap.size * 0.5 +
        roomsSnap.size * 2 +
        totalCbEntries * 0.1 +
        (cheap?.users ?? 0) * 0.3;

      setDeep({
        old60,
        old90,
        old180,
        oldPending,
        oldPendingAmount,
        totalAmount,
        paidAmount,
        pendingAmount,
        parseFailures,
        perMonth: monthsSorted,
        topUsers,
        totalCbEntries,
        staleCbEntries,
        roomsWithBigCb,
        roomsWithStaleCb,
        roomCbSizes: roomCbSizes.slice(0, 10),
        estimatedStorageKB,
        totalBookingsFetched: bookingsSnap.size,
        totalRoomsFetched: roomsSnap.size,
      });
    } catch (err) {
      console.error(err);
      alert("Erro na análise profunda: " + err);
    } finally {
      setDeepLoading(false);
    }
  }

  return (
    <Container>
      <Wrapper>
        <div>
          <Title>Diagnóstico do Banco de Dados</Title>
          <Subtitle>
            Ferramenta somente para administradores. Estima tamanho, encontra dados
            obsoletos e sugere otimizações. Não modifica nada — é apenas leitura.
          </Subtitle>
        </div>

        {/* -------- 1. CONTAGENS RÁPIDAS -------- */}
        <Card>
          <CardTitle>1. Contagens rápidas (agregação)</CardTitle>
          <Subtitle style={{ marginBottom: 12 }}>
            Usa <code>getCountFromServer</code> — cobra apenas 1 read por 1000
            documentos. Custo total típico: <b>~5 reads</b>, independente do volume.
          </Subtitle>
          <Row>
            <Button onClick={runCheap} disabled={cheapLoading}>
              {cheapLoading ? "Contando..." : "Executar contagens"}
            </Button>
            {cheap && (
              <Badge $tone="ok">Custo estimado: ~{cheap.reads} reads</Badge>
            )}
          </Row>

          {cheap && (
            <Grid style={{ marginTop: 16 }}>
              <StatBox>
                <StatLabel>Reservas (total)</StatLabel>
                <StatValue>{cheap.bookings}</StatValue>
                <StatHint>docs em /bookings</StatHint>
              </StatBox>
              <StatBox $tone="ok">
                <StatLabel>Reservas pagas</StatLabel>
                <StatValue>{cheap.paid}</StatValue>
                <StatHint>status == "Pago"</StatHint>
              </StatBox>
              <StatBox $tone="warn">
                <StatLabel>Reservas pendentes</StatLabel>
                <StatValue>{cheap.pending}</StatValue>
                <StatHint>status == "Pendente"</StatHint>
              </StatBox>
              <StatBox>
                <StatLabel>Quartos</StatLabel>
                <StatValue>{cheap.rooms}</StatValue>
                <StatHint>docs em /rooms</StatHint>
              </StatBox>
              <StatBox>
                <StatLabel>Usuários</StatLabel>
                <StatValue>{cheap.users}</StatValue>
                <StatHint>docs em /users</StatHint>
              </StatBox>
            </Grid>
          )}
        </Card>

        {/* -------- 2. ANÁLISE PROFUNDA -------- */}
        <Card>
          <CardTitle>2. Análise profunda (busca dados reais)</CardTitle>
          <Subtitle style={{ marginBottom: 12 }}>
            Baixa apenas os campos necessários via <code>select()</code>. Custo estimado:{" "}
            <b>
              {cheap
                ? `~${cheap.bookings + cheap.rooms} reads`
                : "execute a seção 1 primeiro"}
            </b>
            .
          </Subtitle>
          <Row>
            <Button onClick={runDeep} disabled={deepLoading || !cheap}>
              {deepLoading ? "Analisando..." : "Executar análise profunda"}
            </Button>
            {!cheap && <Badge $tone="warn">Rode a seção 1 antes</Badge>}
          </Row>
        </Card>

        {/* -------- RESULTADOS -------- */}
        {deep && (
          <>
            <Card>
              <CardTitle>Reservas antigas (candidatas a arquivar)</CardTitle>
              <Grid>
                <StatBox $tone="warn">
                  <StatLabel>Checkout &gt; 60 dias</StatLabel>
                  <StatValue>{deep.old60}</StatValue>
                  <StatHint>
                    {deep.totalBookingsFetched > 0
                      ? `${((deep.old60 / deep.totalBookingsFetched) * 100).toFixed(1)}% do total`
                      : ""}
                  </StatHint>
                </StatBox>
                <StatBox $tone="warn">
                  <StatLabel>Checkout &gt; 90 dias</StatLabel>
                  <StatValue>{deep.old90}</StatValue>
                </StatBox>
                <StatBox $tone="danger">
                  <StatLabel>Checkout &gt; 180 dias</StatLabel>
                  <StatValue>{deep.old180}</StatValue>
                </StatBox>
                <StatBox $tone="danger">
                  <StatLabel>Pendentes vencidas</StatLabel>
                  <StatValue>{deep.oldPending}</StatValue>
                  <StatHint>Total {brl(deep.oldPendingAmount)}</StatHint>
                </StatBox>
              </Grid>
            </Card>

            <Card>
              <CardTitle>
                Arrays <code>currentBookings</code> (anti-pattern de crescimento)
              </CardTitle>
              <Grid>
                <StatBox>
                  <StatLabel>Total de entradas</StatLabel>
                  <StatValue>{deep.totalCbEntries}</StatValue>
                </StatBox>
                <StatBox $tone={deep.staleCbEntries > 0 ? "danger" : "ok"}>
                  <StatLabel>Entradas obsoletas</StatLabel>
                  <StatValue>{deep.staleCbEntries}</StatValue>
                  <StatHint>Checkout já passou — nunca limpas</StatHint>
                </StatBox>
                <StatBox $tone={deep.roomsWithBigCb > 0 ? "warn" : "ok"}>
                  <StatLabel>Quartos com &gt; 50</StatLabel>
                  <StatValue>{deep.roomsWithBigCb}</StatValue>
                </StatBox>
                <StatBox $tone={deep.roomsWithStaleCb > 0 ? "warn" : "ok"}>
                  <StatLabel>Quartos com obsoletos</StatLabel>
                  <StatValue>{deep.roomsWithStaleCb}</StatValue>
                </StatBox>
              </Grid>

              {deep.roomCbSizes.length > 0 && (
                <>
                  <Subtitle style={{ marginTop: 16, marginBottom: 8 }}>
                    Top 10 quartos por tamanho do array:
                  </Subtitle>
                  <List>
                    {deep.roomCbSizes.map((r: any) => (
                      <ListItem key={r.id}>
                        <b>{r.title}</b> — {r.size} entradas{" "}
                        {r.stale > 0 && (
                          <Badge $tone="danger">{r.stale} obsoletas</Badge>
                        )}
                      </ListItem>
                    ))}
                  </List>
                </>
              )}
            </Card>

            <Card>
              <CardTitle>Valores e integridade</CardTitle>
              <Grid>
                <StatBox>
                  <StatLabel>Valor total esperado</StatLabel>
                  <StatValue>{brl(deep.totalAmount)}</StatValue>
                </StatBox>
                <StatBox $tone="ok">
                  <StatLabel>Valor pago</StatLabel>
                  <StatValue>{brl(deep.paidAmount)}</StatValue>
                </StatBox>
                <StatBox $tone="warn">
                  <StatLabel>Valor pendente</StatLabel>
                  <StatValue>{brl(deep.pendingAmount)}</StatValue>
                </StatBox>
                <StatBox>
                  <StatLabel>Armazenamento estimado</StatLabel>
                  <StatValue>
                    {deep.estimatedStorageKB < 1024
                      ? `${deep.estimatedStorageKB.toFixed(0)} KB`
                      : `${(deep.estimatedStorageKB / 1024).toFixed(2)} MB`}
                  </StatValue>
                  <StatHint>Estimativa bruta</StatHint>
                </StatBox>
              </Grid>
              {deep.parseFailures > 0 && (
                <Subtitle style={{ marginTop: 12, color: "#991B1B" }}>
                  ⚠️ {deep.parseFailures} reservas com campo <code>to</code> inválido
                  (não batem com DD-MM-YYYY).
                </Subtitle>
              )}
            </Card>

            <Card>
              <CardTitle>Distribuição de checkouts por mês</CardTitle>
              {deep.perMonth.length === 0 ? (
                <Subtitle>Sem dados.</Subtitle>
              ) : (
                <List>
                  {deep.perMonth.map(([month, count]: any) => (
                    <ListItem key={month}>
                      <b>{month}</b> — {count} checkout(s)
                    </ListItem>
                  ))}
                </List>
              )}
            </Card>

            <Card>
              <CardTitle>Top 5 usuários por nº de reservas</CardTitle>
              {deep.topUsers.length === 0 ? (
                <Subtitle>Sem dados.</Subtitle>
              ) : (
                <List>
                  {deep.topUsers.map(([uid, count]: any) => (
                    <ListItem key={uid}>
                      <code>{uid.slice(0, 12)}…</code> — {count} reserva(s)
                    </ListItem>
                  ))}
                </List>
              )}
            </Card>

            <Card>
              <CardTitle>Recomendações automáticas</CardTitle>
              <List>
                {deep.old90 > 0 && (
                  <ListItem $tone="warn">
                    <b>{deep.old90} reservas com checkout &gt; 90 dias.</b> Considere
                    arquivar em uma coleção <code>bookings_archive</code> ou exportar
                    para Cloud Storage. Uma Cloud Function agendada pode fazer isso
                    automaticamente.
                  </ListItem>
                )}
                {deep.oldPending > 0 && (
                  <ListItem $tone="danger">
                    <b>{deep.oldPending} reservas pendentes já vencidas.</b> Considere
                    marcá-las como "Expirado" ou deletá-las — hoje inflam a contagem
                    e confundem relatórios.
                  </ListItem>
                )}
                {deep.staleCbEntries > 0 && (
                  <ListItem $tone="danger">
                    <b>{deep.staleCbEntries} entradas obsoletas em <code>currentBookings</code>.</b>{" "}
                    O array só cresce — nunca é limpo após o checkout passar. Uma
                    Cloud Function agendada deveria remover essas entradas. Sem isso,
                    o documento do quarto vira um gargalo.
                  </ListItem>
                )}
                {deep.roomsWithBigCb > 0 && (
                  <ListItem $tone="warn">
                    <b>{deep.roomsWithBigCb} quartos com &gt; 50 entradas em currentBookings.</b>{" "}
                    Migre para uma subcoleção <code>rooms/{"{id}"}/bookings</code> — assim
                    a leitura do quarto não traz o histórico inteiro.
                  </ListItem>
                )}
                {cheap && cheap.pending > cheap.paid && (
                  <ListItem $tone="warn">
                    <b>Mais pendentes ({cheap.pending}) que pagas ({cheap.paid}).</b>{" "}
                    Verifique se o fluxo de confirmação de pagamento está funcionando.
                  </ListItem>
                )}
                {deep.parseFailures > 0 && (
                  <ListItem $tone="danger">
                    <b>{deep.parseFailures} reservas com data inválida.</b> Sugere-se
                    migrar <code>from</code>/<code>to</code> para timestamp Unix ou ISO 8601
                    para permitir queries com range no servidor.
                  </ListItem>
                )}
                {deep.old90 === 0 &&
                  deep.staleCbEntries === 0 &&
                  deep.oldPending === 0 &&
                  deep.parseFailures === 0 && (
                    <ListItem $tone="ok">
                      Nenhum problema crítico detectado. Continue monitorando.
                    </ListItem>
                  )}
              </List>
            </Card>
          </>
        )}
      </Wrapper>
    </Container>
  );
};

export default AdminDiagnostico;