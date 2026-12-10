import React, { Fragment } from 'react';

import './supporter-logos.css';

const SupporterLogos = () => (
    <Fragment>
        <h2 className="h3">Instytucje realizujące i partnerzy</h2>
        <ul className="logo-list">
            <li>
                <a href="https://www.put.poznan.pl/">Politechnika Poznańska</a>
            </li>
            <li>
                <a href="https://niaiu.pl/">Narodowy Instytut Architektury i Urbanistyki (NIAiU)</a>
            </li>
            <li>
                <a href="https://colouringcities.org/">Colouring Cities Research Programme (CCRP)</a>
            </li>
        </ul>
    </Fragment>
);

export default SupporterLogos;
