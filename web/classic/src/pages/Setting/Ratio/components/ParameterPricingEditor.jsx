/*
Copyright (C) 2025 QuantumNous

This program is free software: you can redistribute it and/or modify
it under the terms of the GNU Affero General Public License as
published by the Free Software Foundation, either version 3 of the
License, or (at your option) any later version.

This program is distributed in the hope that it will be useful,
but WITHOUT ANY WARRANTY; without even the implied warranty of
MERCHANTABILITY or FITNESS FOR A PARTICULAR PURPOSE. See the
GNU Affero General Public License for more details.

You should have received a copy of the GNU Affero General Public License
along with this program. If not, see <https://www.gnu.org/licenses/>.

For commercial licensing, please contact support@quantumnous.com
*/
import React, { useState, useMemo, useCallback } from 'react';
import {
  Button,
  Card,
  Input,
  Select,
  Tag,
  Typography,
} from '@douyinfe/semi-ui';
import { IconDelete, IconPlus } from '@douyinfe/semi-icons';

const { Title, Text } = Typography;

const RESOLUTION_OPTIONS = [
  { value: '480p', label: '480p' },
  { value: '540p', label: '540p' },
  { value: '720p', label: '720p' },
  { value: '1080p', label: '1080p' },
  { value: '1k', label: '1k' },
  { value: '2k', label: '2k' },
  { value: '4k', label: '4k' },
];

function createDefaultConfig() {
  return {
    priceMatrix: [],
    defaultPrice: '',
  };
}

function generateExpr(config) {
  if (!config || !config.priceMatrix || config.priceMatrix.length === 0) {
    if (config?.defaultPrice) {
      return `v2:tier("base", ${config.defaultPrice})`;
    }
    return 'v2:0';
  }

  const conditions = config.priceMatrix
    .filter((row) => row.price && row.price !== '')
    .map((row, index) => {
      if (!row.mode || row.mode === '') return null;

      const pricePerSecond = Number(row.price) || 0;
      const label = row.label || `${row.mode}_${index + 1}`;
      
      return `(param("resolution") == "${row.mode}" || param("size") == "${row.mode}" || param("mode") == "${row.mode}") ? tier("${label}", ${pricePerSecond} * toNumber(coalesce(param("duration"), param("seconds"))))`;
    })
    .filter(Boolean);

  if (conditions.length === 0) {
    if (config.defaultPrice) {
      return `v2:tier("base", ${config.defaultPrice})`;
    }
    return 'v2:0';
  }

  let expr = conditions.join(' : ');
  
  if (config.defaultPrice && config.defaultPrice !== '') {
    expr += ` : tier("default", ${config.defaultPrice})`;
  } else {
    expr += ' : 0';
  }

  return `v2:${expr}`;
}

function parseExpr(expr) {
  if (!expr) return createDefaultConfig();

  const config = createDefaultConfig();
  
  let body = expr;
  if (expr.startsWith('v2:')) {
    body = expr.slice(3);
  }
  
  const conditionRegex = /param\("(?:resolution|size|mode)"\)\s*==\s*"([^"]+)"/g;
  const tierRegex = /tier\("([^"]+)",\s*([\d.]+)/g;

  let match;
  const tiers = [];
  
  while ((match = tierRegex.exec(body)) !== null) {
    tiers.push({
      label: match[1],
      price: match[2],
    });
  }

  const modes = [];
  const modeSet = new Set();
  while ((match = conditionRegex.exec(body)) !== null) {
    if (!modeSet.has(match[1])) {
      modeSet.add(match[1]);
      modes.push(match[1]);
    }
  }

  config.priceMatrix = modes.map((mode, index) => ({
    mode,
    price: tiers[index]?.price || '',
    label: tiers[index]?.label || '',
  }));

  if (tiers.length > modes.length) {
    const defaultTier = tiers[tiers.length - 1];
    if (defaultTier.label === 'default' || !modes.find((_, i) => tiers[i]?.label === defaultTier.label)) {
      config.defaultPrice = defaultTier.price;
    }
  }

  return config;
}

function PriceRow({ row, onUpdate, onRemove, t, index }) {
  const handleModeChange = (value) => {
    onUpdate(index, { ...row, mode: value });
  };

  const handlePriceChange = (value) => {
    onUpdate(index, { ...row, price: value });
  };

  const handleLabelChange = (value) => {
    onUpdate(index, { ...row, label: value });
  };

  return (
    <div
      style={{
        display: 'grid',
        gridTemplateColumns: '1fr 140px 100px auto',
        gap: 8,
        alignItems: 'center',
        padding: '8px 12px',
        border: '1px solid var(--semi-color-border)',
        borderRadius: 6,
        marginBottom: 8,
      }}
    >
      <Select
        size="small"
        value={row.mode || ''}
        onChange={handleModeChange}
        placeholder={t('选择分辨率')}
      >
        {RESOLUTION_OPTIONS.map((opt) => (
          <Select.Option key={opt.value} value={opt.value}>
            {opt.label}
          </Select.Option>
        ))}
      </Select>
      <Input
        size="small"
        value={row.price || ''}
        onChange={handlePriceChange}
        placeholder={t('输入每秒价格')}
        suffix="$/s"
      />
      <Input
        size="small"
        value={row.label || ''}
        onChange={handleLabelChange}
        placeholder={t('档位名称')}
      />
      <Button
        icon={<IconDelete />}
        type="danger"
        theme="borderless"
        size="small"
        onClick={() => onRemove(index)}
      />
    </div>
  );
}

export default function ParameterPricingEditor({ model, onExprChange, t }) {
  const currentExpr = model?.billingExpr || '';
  const modelName = model?.name || '';
  
  const [config, setConfig] = useState(() => {
    if (currentExpr && currentExpr.includes('param(')) {
      return parseExpr(currentExpr);
    }
    return createDefaultConfig();
  });
  const [prevModelName, setPrevModelName] = useState(modelName);
  const [prevExpr, setPrevExpr] = useState(currentExpr);

  React.useEffect(() => {
    if (modelName !== prevModelName) {
      if (currentExpr && currentExpr.includes('param(')) {
        setConfig(parseExpr(currentExpr));
      } else {
        setConfig(createDefaultConfig());
      }
      setPrevModelName(modelName);
      setPrevExpr(currentExpr);
      return;
    }
    if (currentExpr !== prevExpr && currentExpr && !currentExpr.includes('tier(')) {
      setPrevExpr(currentExpr);
    }
  }, [modelName, currentExpr, prevModelName, prevExpr]);

  const { priceMatrix, defaultPrice } = config;

  const effectiveExpr = useMemo(() => {
    return generateExpr(config);
  }, [config]);

  React.useEffect(() => {
    if (effectiveExpr !== model?.billingExpr) {
      onExprChange(effectiveExpr);
    }
  }, [effectiveExpr, model?.billingExpr, onExprChange]);

  const addPriceRow = useCallback(() => {
    const newRow = { mode: '', price: '', label: '' };
    setConfig((prev) => ({
      ...prev,
      priceMatrix: [...prev.priceMatrix, newRow],
    }));
  }, []);

  const updatePriceRow = useCallback((index, newRow) => {
    setConfig((prev) => ({
      ...prev,
      priceMatrix: prev.priceMatrix.map((row, i) =>
        i === index ? newRow : row
      ),
    }));
  }, []);

  const removePriceRow = useCallback((index) => {
    setConfig((prev) => ({
      ...prev,
      priceMatrix: prev.priceMatrix.filter((_, i) => i !== index),
    }));
  }, []);

  const handleDefaultPriceChange = useCallback((value) => {
    setConfig((prev) => ({
      ...prev,
      defaultPrice: value,
    }));
  }, []);

  return (
    <div>
      <Card
        bodyStyle={{ padding: 16 }}
        style={{ marginBottom: 16 }}
        title={t('分辨率定价')}
      >
        <div style={{ marginBottom: 12, padding: '8px 12px', background: 'var(--semi-color-fill-0)', borderRadius: 6 }}>
          <Text size="small" style={{ color: 'var(--semi-color-text-2)' }}>
            {t('根据分辨率配置每秒价格，系统自动根据请求中的 duration 参数计算总费用。')}
          </Text>
        </div>

        <div
          style={{
            display: 'grid',
            gridTemplateColumns: '1fr 140px 100px auto',
            gap: 8,
            marginBottom: 8,
            fontWeight: 600,
            color: 'var(--semi-color-text-2)',
            fontSize: 12,
          }}
        >
          <div>{t('分辨率')}</div>
          <div>{t('价格 ($/秒)')}</div>
          <div>{t('档位名称')}</div>
          <div />
        </div>

        {priceMatrix.map((row, index) => (
          <PriceRow
            key={index}
            row={row}
            onUpdate={updatePriceRow}
            onRemove={removePriceRow}
            t={t}
            index={index}
          />
        ))}

        <Button
          icon={<IconPlus />}
          size="small"
          theme="light"
          onClick={addPriceRow}
          style={{ marginTop: 8 }}
        >
          {t('添加分辨率价格')}
        </Button>
      </Card>

      <Card bodyStyle={{ padding: 16 }} title={t('兜底价格')}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
          <Text size="small" style={{ color: 'var(--semi-color-text-2)' }}>
            {t('当没有匹配的分辨率时使用此价格（按秒计费）')}
          </Text>
          <Input
            size="small"
            value={defaultPrice || ''}
            onChange={handleDefaultPriceChange}
            placeholder={t('输入兜底价格')}
            suffix="$/s"
            style={{ width: 180 }}
          />
        </div>
      </Card>

      <Card
        bodyStyle={{ padding: 16 }}
        style={{ marginTop: 16, background: 'var(--semi-color-fill-0)' }}
      >
        <div className="font-medium mb-3">{t('生成的表达式')}</div>
        <div className="text-xs text-gray-500 mb-3">
          {t('以下是根据您的配置自动生成的计费表达式')}
        </div>
        <Text
          style={{
            fontFamily: 'monospace',
            fontSize: 12,
            padding: '8px 12px',
            background: 'var(--semi-color-bg-2)',
            borderRadius: 4,
            wordBreak: 'break-all',
          }}
        >
          {effectiveExpr}
        </Text>
      </Card>
    </div>
  );
}
