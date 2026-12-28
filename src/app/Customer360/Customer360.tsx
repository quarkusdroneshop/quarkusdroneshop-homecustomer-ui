import React from 'react';
import {
  PageSection,
  TextContent,
  Text,
  Card,
  CardBody,
  CardTitle,
  Gallery,
  GalleryItem,
  Spinner,
  Alert,
  TextInput,
  Label,
  Modal,
  ModalVariant,
  Progress, Switch,
} from '@patternfly/react-core';
import { Table, Thead, Tr, Th, Tbody, Td } from '@patternfly/react-table';
import { gql } from '@apollo/client';
import client from 'src/apolloclient';

// Customer 360 データプロダクト (dataproduct-customer-360) の顧客プロファイル。
// 個人情報を含むため、最初は homeoffice-backend が氏名・会員ID を一部伏せた (masked) 状態で表示する。画面の切替で解除できる。
const GET_PURCHASES = gql`
  query CustomerPurchases($customerId: String!) {
    customerPurchases(customerId: $customerId) {
      orderId
      orderedAt
      location
      orderCount
      items
      total
    }
  }
`;

interface Purchase {
  orderId: string;
  orderedAt: number;
  location: string | null;
  orderCount: number;
  items: string[] | null;
  total: number | null;
}

const GET_CUSTOMER_360 = gql`
  query Customer360($masked: Boolean!) {
    customer360(masked: $masked) {
      customerId
      customerName
      loyaltyMemberId
      lastLocation
      lastOrderId
      lastOrderAt
      totalOrders
      updatedAt
    }
  }
`;

interface CustomerProfile {
  customerId: string;
  customerName: string;
  loyaltyMemberId: string | null;
  lastLocation: string | null;
  lastOrderId: string | null;
  lastOrderAt: number;
  totalOrders: number;
  updatedAt: number;
}

// 累計の注文がこの件数以上の顧客に、VIP マークを付ける
const VIP_ORDERS = 5;
const vipMark = (c: CustomerProfile) =>
  c.totalOrders >= VIP_ORDERS ? <Label color="gold" isCompact style={{ marginLeft: 8 }}>VIP</Label> : null;

type State = {
  customers: CustomerProfile[];
  loading: boolean;
  error: string | null;
  filter: string;
  fetchedAt: number | null;
  selected: CustomerProfile | null;
  purchases: Purchase[] | null;
  purchasesError: string | null;
  masked: boolean;
};

const fmt = (ms: number): string =>
  ms ? new Date(ms).toLocaleString('ja-JP', { month: 'numeric', day: 'numeric', hour: '2-digit', minute: '2-digit' }) : '-';

export class Customer360 extends React.Component<{}, State> {
  private intervalId: number | null = null;

  constructor(props: {}) {
    super(props);
    this.state = { customers: [], loading: true, error: null, filter: '', fetchedAt: null, selected: null, purchases: null, purchasesError: null, masked: true };
    this.loadData = this.loadData.bind(this);
  }

  componentDidMount() {
    this.loadData();
    this.intervalId = window.setInterval(this.loadData, 10000);
  }

  componentWillUnmount() {
    if (this.intervalId !== null) clearInterval(this.intervalId);
  }

  setMasked(masked: boolean) {
    // 切り替え前の内容は残さない
    this.setState({ masked, customers: [], loading: true, selected: null, purchases: null }, this.loadData);
  }

  loadData() {
    const { masked } = this.state;
    client
      .query({ query: GET_CUSTOMER_360, variables: { masked }, fetchPolicy: 'no-cache' })
      .then((res) => {
        // 切り替え前の問い合わせの結果が後から届いても、使わない
        if (masked !== this.state.masked) return;
        const customers: CustomerProfile[] = res?.data?.customer360 ?? [];
        this.setState({ customers, loading: false, error: null, fetchedAt: Date.now() });
      })
      .catch((err) => {
        console.error('Customer360 GraphQL error:', err);
        this.setState({ loading: false, error: String(err) });
      });
  }

  openCustomer(c: CustomerProfile) {
    this.setState({ selected: c, purchases: null, purchasesError: null });
    client
      .query({ query: GET_PURCHASES, variables: { customerId: c.customerId }, fetchPolicy: 'no-cache' })
      .then((res) => this.setState({ purchases: res?.data?.customerPurchases ?? [] }))
      .catch((err) => this.setState({ purchases: [], purchasesError: String(err) }));
  }

  // 購入履歴からの分析: 回数・期間・購入間隔・店舗別・品目別・金額(明細のある注文のみ)
  renderAnalysis() {
    const { purchases, purchasesError } = this.state;
    if (purchasesError) return <Alert variant="danger" isInline title="購入履歴を取得できませんでした">{purchasesError}</Alert>;
    if (!purchases) return <Spinner size="lg" aria-label="読み込み中" />;
    if (purchases.length === 0) return <Text component="p">購入履歴がありません</Text>;
    const asc = [...purchases].sort((a, b) => a.orderedAt - b.orderedAt);
    const first = asc[0].orderedAt;
    const last = asc[asc.length - 1].orderedAt;
    const gaps = asc.slice(1).map((p, i) => p.orderedAt - asc[i].orderedAt).filter((g) => g > 0);
    const avgGapH = gaps.length ? gaps.reduce((a, b) => a + b, 0) / gaps.length / 3600000 : 0;
    const withDetail = purchases.filter((p) => p.total !== null);
    const spend = withDetail.reduce((n, p) => n + (p.total ?? 0), 0);
    const count = (vals: string[]): [string, number][] => {
      const m: Record<string, number> = {};
      vals.forEach((v) => (m[v] = (m[v] ?? 0) + 1));
      return Object.entries(m).sort((a, b) => b[1] - a[1]);
    };
    const itemCounts = count(purchases.flatMap((p) => p.items ?? []));
    const locCounts = count(purchases.map((p) => p.location ?? '不明'));
    const bar = (rows: [string, number][]) =>
      rows.map(([k, v]) => (
        <div key={k} style={{ marginBottom: 6 }}>
          <Progress value={(v / rows[0][1]) * 100} title={`${k} (${v})`} measureLocation="none" size="sm" aria-label={k} />
        </div>
      ));
    const kpis: [string, string][] = [
      ['購入回数', String(purchases.length)],
      ['初回購入', fmt(first)],
      ['直近購入', fmt(last)],
      ['平均購入間隔', gaps.length ? `${avgGapH.toFixed(1)} 時間` : '-'],
      ['明細ありの購入額', withDetail.length ? `$${spend.toFixed(2)}` : '-'],
      ['平均単価 (明細あり)', withDetail.length ? `$${(spend / withDetail.length).toFixed(2)}` : '-'],
    ];
    return (
      <>
        <Gallery hasGutter minWidths={{ default: '150px' }} style={{ marginBottom: 16 }}>
          {kpis.map(([t, v]) => (
            <GalleryItem key={t}>
              <Card isCompact>
                <CardTitle>{t}</CardTitle>
                <CardBody><Text component="h3">{v}</Text></CardBody>
              </Card>
            </GalleryItem>
          ))}
        </Gallery>
        <Gallery hasGutter minWidths={{ default: '260px' }} style={{ marginBottom: 16 }}>
          <GalleryItem>
            <Card isCompact>
              <CardTitle>購入店舗</CardTitle>
              <CardBody>{bar(locCounts)}</CardBody>
            </Card>
          </GalleryItem>
          <GalleryItem>
            <Card isCompact>
              <CardTitle>購入品目 (明細のある注文)</CardTitle>
              <CardBody>{itemCounts.length ? bar(itemCounts) : <span style={{ opacity: 0.7 }}>明細なし</span>}</CardBody>
            </Card>
          </GalleryItem>
        </Gallery>
        <Table aria-label="購入履歴" variant="compact">
          <Thead>
            <Tr><Th>日時</Th><Th>注文ID</Th><Th>店舗</Th><Th>品目</Th><Th>金額</Th><Th>累計回数</Th></Tr>
          </Thead>
          <Tbody>
            {purchases.map((p) => (
              <Tr key={p.orderId}>
                <Td dataLabel="日時">{fmt(p.orderedAt)}</Td>
                <Td dataLabel="注文ID"><code>{p.orderId.slice(0, 8)}</code></Td>
                <Td dataLabel="店舗">{p.location ?? '-'}</Td>
                <Td dataLabel="品目">{p.items ? p.items.join(', ') : <span style={{ opacity: 0.6 }}>明細なし</span>}</Td>
                <Td dataLabel="金額">{p.total !== null ? `$${p.total.toFixed(2)}` : '-'}</Td>
                <Td dataLabel="累計回数">{p.orderCount}</Td>
              </Tr>
            ))}
          </Tbody>
        </Table>
        <Text component="small" style={{ opacity: 0.7 }}>
          購入履歴は Customer 360 の更新履歴から復元しています。品目・金額は、注文データが取得できた注文のみ表示します。
        </Text>
      </>
    );
  }

  render() {
    const { customers, loading, error, filter, fetchedAt } = this.state;
    const q = filter.trim().toLowerCase();
    const rows = q
      ? customers.filter((c) =>
          [c.customerName, c.loyaltyMemberId, c.lastLocation, c.lastOrderId].some((v) => (v ?? '').toLowerCase().includes(q))
        )
      : customers;
    const totalOrders = customers.reduce((n, c) => n + c.totalOrders, 0);
    const members = customers.filter((c) => c.loyaltyMemberId).length;
    const latest = customers.reduce((m, c) => Math.max(m, c.lastOrderAt), 0);

    return (
      <React.Fragment>
        <PageSection className="shop-title">
          <TextContent>
            <Text component="h1">Customer 360</Text>
          </TextContent>
        </PageSection>
        <PageSection>
          {error && <Alert variant="danger" isInline title="Customer 360 を取得できませんでした" style={{ marginBottom: 16 }}>{error}</Alert>}
          <Gallery hasGutter minWidths={{ default: '200px' }} style={{ marginBottom: 16 }}>
            <GalleryItem>
              <Card isCompact>
                <CardTitle>顧客数</CardTitle>
                <CardBody><Text component="h2">{customers.length}</Text></CardBody>
              </Card>
            </GalleryItem>
            <GalleryItem>
              <Card isCompact>
                <CardTitle>累計注文数</CardTitle>
                <CardBody><Text component="h2">{totalOrders}</Text></CardBody>
              </Card>
            </GalleryItem>
            <GalleryItem>
              <Card isCompact>
                <CardTitle>会員 (ID あり)</CardTitle>
                <CardBody><Text component="h2">{members}</Text></CardBody>
              </Card>
            </GalleryItem>
            <GalleryItem>
              <Card isCompact>
                <CardTitle>最終注文</CardTitle>
                <CardBody><Text component="h2">{fmt(latest)}</Text></CardBody>
              </Card>
            </GalleryItem>
          </Gallery>
          <Card>
            <CardBody>
              <div style={{ display: 'flex', gap: 12, alignItems: 'center', marginBottom: 12, flexWrap: 'wrap' }}>
                <TextInput
                  type="search"
                  aria-label="顧客を絞り込み"
                  placeholder="氏名・会員ID・店舗・注文ID で絞り込み"
                  value={filter}
                  onChange={(v: string) => this.setState({ filter: v })}
                  style={{ maxWidth: 380 }}
                />
                <Switch
                  id="mask-switch"
                  label="マスク表示"
                  labelOff="マスク解除中 (個人情報を表示)"
                  isChecked={this.state.masked}
                  onChange={(checked: boolean) => this.setMasked(checked)}
                />
                {fetchedAt && <span style={{ opacity: 0.7 }}>更新 {fmt(fetchedAt)} (10 秒ごと)</span>}
              </div>
              {loading ? (
                <Spinner size="lg" aria-label="読み込み中" />
              ) : (
                <Table aria-label="Customer 360" variant="compact">
                  <Thead>
                    <Tr>
                      <Th>顧客</Th>
                      <Th>会員ID</Th>
                      <Th>直近の店舗</Th>
                      <Th>最終注文ID</Th>
                      <Th>最終注文</Th>
                      <Th>累計注文数</Th>
                      <Th>更新</Th>
                    </Tr>
                  </Thead>
                  <Tbody>
                    {rows.length === 0 && (
                      <Tr>
                        <Td colSpan={7}>{customers.length === 0 ? 'まだ顧客プロファイルがありません' : '該当する顧客がありません'}</Td>
                      </Tr>
                    )}
                    {rows.map((c) => (
                      <Tr key={c.customerId} onClick={() => this.openCustomer(c)} style={{ cursor: 'pointer' }}>
                        <Td dataLabel="顧客">{c.customerName}{vipMark(c)}</Td>
                        <Td dataLabel="会員ID">{c.loyaltyMemberId ?? '-'}</Td>
                        <Td dataLabel="直近の店舗">{c.lastLocation ?? '-'}</Td>
                        <Td dataLabel="最終注文ID"><code>{(c.lastOrderId ?? '-').slice(0, 8)}</code></Td>
                        <Td dataLabel="最終注文">{fmt(c.lastOrderAt)}</Td>
                        <Td dataLabel="累計注文数">{c.totalOrders}</Td>
                        <Td dataLabel="更新">{fmt(c.updatedAt)}</Td>
                      </Tr>
                    ))}
                  </Tbody>
                </Table>
              )}
            </CardBody>
          </Card>
        </PageSection>
        <Modal
          variant={ModalVariant.large}
          title={this.state.selected ? `顧客分析: ${this.state.selected.customerName}${this.state.selected.loyaltyMemberId ? ' (会員 ' + this.state.selected.loyaltyMemberId + ')' : ''}` : ''}
          aria-label="顧客分析"
          isOpen={this.state.selected !== null}
          onClose={() => this.setState({ selected: null, purchases: null })}
        >
          {this.state.selected && vipMark(this.state.selected) && (
            <Text component="p">{vipMark(this.state.selected)} 累計 {this.state.selected.totalOrders} 件の注文があります</Text>
          )}
          {this.state.selected && this.renderAnalysis()}
        </Modal>
      </React.Fragment>
    );
  }
}
