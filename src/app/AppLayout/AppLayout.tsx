import * as React from 'react';
import { NavLink } from 'react-router-dom';
import { SkipToContent, Tooltip } from '@patternfly/react-core';
import { routes, IAppRoute } from '@app/routes';
import logo from '@app/images/drone-16x16.png';
// eslint-disable-next-line @typescript-eslint/no-var-requires
const packageJson: { version: string } = require('../../../package.json');
import BellIcon from '@patternfly/react-icons/dist/js/icons/bell-icon';
import ExclamationCircleIcon from '@patternfly/react-icons/dist/js/icons/exclamation-circle-icon';
import { gql } from '@apollo/client';
import client from 'src/apolloclient';
import { subscribeSystemAlerts } from '@app/utils/systemHealthStore';
import '@app/app.css';

const GET_INVENTORY = gql`
  query InventoryHealthCheck {
    inventoryLevels {
      itemName
      remaining
      capacity
    }
  }
`;

interface IAppLayout {
  children: React.ReactNode;
}

interface NotificationState {
  systemAlert: boolean;
  alertMessages: string[];
}

const AppLayout: React.FunctionComponent<IAppLayout> = ({ children }) => {
  const [notifications, setNotifications] = React.useState<NotificationState>({
    systemAlert: false,
    alertMessages: [],
  });

  // 30 秒ごとに、在庫の残りとバックエンドの応答を確認する
  React.useEffect(() => {
    const poll = () => {
      const msgs: string[] = [];
      let sysAlert = false;

      client
        .query({ query: GET_INVENTORY, fetchPolicy: 'no-cache' })
        .then(res => {
          const levels = res?.data?.inventoryLevels ?? [];
          const critical = levels.filter((i: any) => i.capacity > 0 && (i.remaining / i.capacity) < 0.1);
          if (critical.length > 0) {
            sysAlert = true;
            msgs.push(`Low inventory: ${critical.map((i: any) => i.itemName).join(', ')}`);
          }
        })
        .catch(() => {
          sysAlert = true;
          msgs.push('Backend unreachable');
        })
        .finally(() => {
          setNotifications(prev => ({
            systemAlert: sysAlert,
            alertMessages: [...msgs, ...prev.alertMessages.filter(m => m.includes('Not fetched') || m.includes('commits'))],
          }));
        });
    };

    poll();
    const id = window.setInterval(poll, 30000);
    return () => clearInterval(id);
  }, []);

  // Subscribe to SystemComponents GitHub fetch alerts
  React.useEffect(() => {
    const unsubscribe = subscribeSystemAlerts(sysAlerts => {
      if (sysAlerts.length > 0) {
        setNotifications(prev => ({
          ...prev,
          systemAlert: true,
          alertMessages: [
            ...prev.alertMessages.filter(m => !m.includes('Not fetched') && !m.includes('commits') && !m.includes('No recent')),
            ...sysAlerts,
          ],
        }));
      }
    });
    return unsubscribe;
  }, []);

  const hasAlert = notifications.systemAlert;
  const tooltipMsg = notifications.alertMessages.length > 0
    ? notifications.alertMessages.join(' / ')
    : 'すべて正常';

  // 通知アイコン + Release バージョン
  const HeaderTools = (
      <div className="app-notification-badge" style={{ display: 'inline-flex', alignItems: 'center', gap: '10px' }}>
        <Tooltip content={tooltipMsg} position="bottom">
          <span style={{ position: 'relative', display: 'inline-flex', alignItems: 'center', cursor: 'default' }}>
            {hasAlert ? (
              <ExclamationCircleIcon
                style={{ color: '#c9190b', fontSize: '18px' }}
                aria-label="システム警告あり"
              />
            ) : (
              <BellIcon
                style={{ color: '#8a8d90', fontSize: '18px' }}
                aria-label="通知なし"
              />
            )}
            {hasAlert && <span className="app-notification-dot" />}
          </span>
        </Tooltip>
        <span>Release {packageJson.version}</span>
      </div>
  );

  // 上部バーのタブ。左メニューは置かない (生産管理の担当者画面と同じ並び)
  const tabs = routes.reduce<IAppRoute[]>((all, route) => all.concat(route.routes ?? [route]), []).filter((r) => r.label);

  return (
    <div className="shop">
      <SkipToContent href="#primary-app-container">Skip to Content</SkipToContent>
      <header className="shop-header">
        <NavLink to="/" className="shop-brand">
          <img src={logo} alt="" />
          Quarkus Droneshop Customer
        </NavLink>
        {tabs.map((route) => (
          <NavLink key={route.path} exact to={route.path} className="shop-tab" activeClassName="current">
            {route.label}
          </NavLink>
        ))}
        <div className="shop-tools">{HeaderTools}</div>
      </header>
      <main className="pf-c-page__main shop-main" id="primary-app-container" tabIndex={-1}>
        {children}
      </main>
    </div>
  );
};

export { AppLayout };
