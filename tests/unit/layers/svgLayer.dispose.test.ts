import { describe, expect, it } from '@jest/globals';
import * as d3 from 'd3';
import { ChoroplethSvgLayer } from '../../../src/layers/svg/choroplethSvgLayer';
import { CircleSvgLayer } from '../../../src/layers/svg/circleSvgLayer';
import { DomIds } from '../../../src/constants/strings';

/**
 * The canvas layers remove their canvas element on dispose. The SVG layers own
 * groups inside a shared overlay, so they have to remove those to match - otherwise
 * a retired layer leaves its drawing behind with nothing left to redraw it.
 */
function makeSvg() {
    const el = document.createElementNS('http://www.w3.org/2000/svg', 'svg') as any;
    document.body.appendChild(el);
    return { el, sel: d3.select(el) };
}

describe('SVG layer dispose', () => {
    it('choropleth layer removes its group and hit layer', () => {
        const { el, sel } = makeSvg();
        const layer = new ChoroplethSvgLayer({
            svg: sel, svgOverlay: el, svgContainer: document.createElement('div'),
            geojson: { type: 'FeatureCollection', features: [] },
            dataKey: 'pcode', categoryValues: [], measureValues: [],
            colorScale: () => '#f00', strokeColor: '#000', strokeWidth: 1, fillOpacity: 1,
            dataPoints: [], tooltipServiceWrapper: { addTooltip: () => { } },
            selectionManager: { select: () => Promise.resolve([]) }
        } as any);

        sel.append('g').attr('id', DomIds.ChoroplethGroup);
        sel.append('g').attr('id', DomIds.ChoroplethHitLayer);

        layer.dispose();

        expect(el.querySelector(`#${DomIds.ChoroplethGroup}`)).toBeNull();
        expect(el.querySelector(`#${DomIds.ChoroplethHitLayer}`)).toBeNull();
    });

    it('circle layer removes its groups, hexbins and effect defs', () => {
        const { el, sel } = makeSvg();
        const layer = new CircleSvgLayer({
            svg: sel, svgOverlay: el, svgContainer: document.createElement('div'),
            dataPoints: [], longitudes: [], latitudes: [],
            circleOptions: {
                minRadius: 5, color1: '#00f', color2: '#0f0', layer1Opacity: 1, layer2Opacity: 1,
                strokeColor: '#000', strokeWidth: 1, chartType: 'h3-hexbin'
            },
            combinedCircleSizeValues: [], circle1SizeValues: [], circle2SizeValues: [],
            minCircleSizeValue: 0, maxCircleSizeValue: 100, circleScale: 1,
            tooltipServiceWrapper: { addTooltip: () => { } },
            selectionManager: { select: () => Promise.resolve([]) }
        } as any);

        const owned = [
            DomIds.CirclesGroup1, DomIds.CirclesGroup2, DomIds.CircleLabelsGroup,
            DomIds.H3HexbinsGroup, DomIds.CircleEffectsDefs, DomIds.CirclesHitLayer
        ];
        owned.forEach(id => sel.append('g').attr('id', id));
        sel.append('g').attr('id', 'someone-elses-group');

        layer.dispose();

        owned.forEach(id => expect(el.querySelector(`#${id}`)).toBeNull());
        expect(el.querySelector('#someone-elses-group')).not.toBeNull();
    });
});
