import { describe, it, expect, jest, beforeEach } from '@jest/globals';
import * as d3 from 'd3';
import { ChoroplethOrchestrator } from '../../../src/orchestration/ChoroplethOrchestrator';
import { CacheService } from '../../../src/services/CacheService';
import * as requestHelpers from '../../../src/utils/requestHelpers';

const geo = {
    type: 'FeatureCollection',
    features: [{
        type: 'Feature',
        properties: { pcode: 'A' },
        geometry: { type: 'Polygon', coordinates: [[[0, 0], [1, 0], [1, 1], [0, 1], [0, 0]]] }
    }]
};

const legendStub: any = {
    hideLegend: () => { }, showLegend: () => { }, createChoroplethLegend: () => { },
    getChoroplethLegendContainer: () => ({ style: {}, setAttribute: () => { } })
};
const dataServiceStub: any = {
    getClassBreaks: () => [0, 1, 2],
    getColorScale: () => ['#000'],
    extractTooltips: () => [],
    getColorFromClassBreaks: () => '#f00',
    processGeoData: () => ({ filteredByOriginal: geo, filteredByBest: geo, usedPcodeKey: 'pcode', bestCount: 1, originalCount: 1 })
};
const choroplethOptions: any = {
    boundaryDataSource: 'custom',
    topoJSON_geoJSON_FileUrl: 'https://example.com/data.geojson',
    layerControl: true, classificationMethod: 'Quantile', showLegend: false,
    locationPcodeNameId: 'pcode', simplificationStrength: 0,
    strokeColor: '#000', strokeWidth: 1, layerOpacity: 1
};
const mapTools: any = {
    renderEngine: 'svg', lockMapExtent: true,
    mapFitPaddingTop: 0, mapFitPaddingRight: 0, mapFitPaddingBottom: 0, mapFitPaddingLeft: 0
};

function makeOrchestrator() {
    const svgEl = document.createElementNS('http://www.w3.org/2000/svg', 'svg') as any;
    const host: any = {
        displayWarningIcon: jest.fn(),
        createSelectionIdBuilder: () => ({ withCategory: () => ({ withMeasure: () => ({ createSelectionId: () => ({}) }) }) })
    };
    const map: any = {
        addLayer: jest.fn(), removeLayer: jest.fn(),
        getView: () => ({ fit: () => { } }),
        getViewport: () => document.createElement('div')
    };
    const orch: any = new ChoroplethOrchestrator({
        svg: d3.select(svgEl), svgOverlay: svgEl, svgContainer: document.createElement('div'),
        legendService: legendStub, host, map,
        selectionManager: { select: () => Promise.resolve([]) } as any,
        tooltipServiceWrapper: { addTooltip: () => { } } as any,
        cacheService: new CacheService()
    } as any);
    return { orch, map, host };
}

const renderOnce = (orch: any) => orch.fetchAndRenderChoroplethLayer(
    choroplethOptions, { values: ['A'] }, { source: { queryName: 'm' }, values: [1] },
    [1], [0, 1], ['#000'], 'pcode',
    [{ pcode: 'A', value: 1, tooltip: [], selectionId: {} }], ['A'],
    dataServiceStub, mapTools, false, ++orch.renderVersion
);

describe('ChoroplethOrchestrator under back-to-back updates', () => {
    beforeEach(() => {
        jest.restoreAllMocks();
        jest.spyOn(requestHelpers, 'appendClientIdQuery').mockImplementation((u: any) => u);
        jest.spyOn(requestHelpers, 'hasOpenRedirect').mockReturnValue(false);
        jest.spyOn(requestHelpers, 'isValidURL').mockReturnValue(true);
        jest.spyOn(requestHelpers, 'enforceHttps').mockReturnValue(true);
        jest.spyOn(requestHelpers, 'isValidJsonResponse').mockImplementation(async () => true);
    });

    it('renders a layer when a second update supersedes an in-flight fetch', async () => {
        let fetchCalls = 0;
        jest.spyOn(requestHelpers, 'fetchWithTimeout').mockImplementation(((_url: any, _ms: any, signal: any) => {
            fetchCalls++;
            return new Promise((resolve, reject) => {
                const timer = setTimeout(() => resolve({
                    ok: true, status: 200, headers: { get: () => null }, json: async () => geo
                } as any), 20);
                signal?.addEventListener?.('abort', () => { clearTimeout(timer); reject(new Error('AbortError')); });
            });
        }) as any);

        const { orch, map, host } = makeOrchestrator();

        // Power BI commonly fires two updates in the same tick (data, then resize).
        // The second aborts the first, and both target the same cache key.
        const first = renderOnce(orch);
        const second = renderOnce(orch);
        await Promise.all([first, second]);

        expect(fetchCalls).toBe(2);
        expect(map.addLayer).toHaveBeenCalledTimes(1);
        expect(orch.getLayer()).toBeTruthy();
        expect(host.displayWarningIcon).not.toHaveBeenCalledWith(
            'GeoBoundaries',
            expect.stringContaining('No boundary data was returned')
        );
    });
});
