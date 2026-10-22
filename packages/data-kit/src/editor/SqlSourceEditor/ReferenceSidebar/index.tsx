import { Col, Grid, Row, Typography } from 'antd';
import React from 'react';
import { buildCategoryAlert } from './categoryAlerts';
import { ReferenceCardList } from './ReferenceCardList';
import type { SqlSourceThreePaneLayoutProps } from './types';

export const SqlSourceThreePaneLayout: React.FC<SqlSourceThreePaneLayoutProps> = ({
    leftPane,
    leftTitle,
    readOnly = false,
    referenceCards,
    referenceBody,
    referenceHeaderExtra,
    referenceIntro,
    referenceTitle,
    selectedCategory,
    showCategoryAlert = true,
}) => {
    const screens = Grid.useBreakpoint();
    const isDesktop = Boolean(screens.lg);
    const hasReferenceIntro = showCategoryAlert || referenceIntro !== undefined;

    return (
        <Row
            gutter={16}
            style={{
                flex: 1,
                minHeight: 0,
                height: '100%',
                overflow: 'hidden',
            }}
        >
            <Col
                flex={isDesktop ? '72%' : '100%'}
                style={{
                    display: 'flex',
                    flexDirection: 'column',
                    minHeight: 0,
                    height: '100%',
                    maxWidth: isDesktop ? '72%' : '100%',
                    overflow: 'hidden',
                }}
            >
                {leftTitle ? (
                    <Typography.Text strong style={{ marginBottom: 8 }}>
                        {leftTitle}
                    </Typography.Text>
                ) : null}
                <div style={{ flex: 1, minHeight: 0, overflow: 'hidden' }}>{leftPane}</div>
            </Col>

            <Col
                flex={isDesktop ? '28%' : '100%'}
                style={{
                    display: 'flex',
                    flexDirection: 'column',
                    minHeight: 0,
                    height: '100%',
                    maxWidth: isDesktop ? '28%' : '100%',
                    overflow: 'hidden',
                }}
            >
                <div
                    style={{
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'space-between',
                        gap: 12,
                        marginBottom: 8,
                    }}
                >
                    {referenceTitle ? (
                        <Typography.Text strong style={{ minWidth: 0 }}>
                            {referenceTitle}
                        </Typography.Text>
                    ) : null}
                    {referenceHeaderExtra ? (
                        // marginLeft:auto 保证标题为空时操作按钮仍靠右
                        <div style={{ flexShrink: 0, marginLeft: 'auto' }}>{referenceHeaderExtra}</div>
                    ) : null}
                </div>
                {hasReferenceIntro ? (
                    <div
                        style={{
                            display: 'flex',
                            flexDirection: 'column',
                            gap: 12,
                            marginBottom: 12,
                            flexShrink: 0,
                            maxHeight: isDesktop ? '34%' : 220,
                            overflowY: 'auto',
                            paddingRight: 8,
                        }}
                    >
                        {showCategoryAlert ? buildCategoryAlert(selectedCategory) : null}
                        {referenceIntro}
                    </div>
                ) : null}
                <div style={{ flex: 1, overflowY: 'auto', paddingRight: 8, minHeight: 0 }}>
                    {referenceBody ? (
                        referenceBody
                    ) : (
                        <ReferenceCardList cards={referenceCards} readOnly={readOnly} />
                    )}
                </div>
            </Col>
        </Row>
    );
};
