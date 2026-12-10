import React, { useState, useEffect, FunctionComponent } from 'react';
import { Link } from 'react-router-dom';

import { dataExtractsApi } from '../../api';
import type { ExtractViewModel } from '../../api';
import { useAuth } from '../auth';

export const DataExtracts: React.FC = () => {
    const { user, isLoading } = useAuth();
    const [extracts, setExtracts] = useState<ExtractViewModel[] | undefined>(undefined);
    const [latestExtract, setLatestExtract] = useState<ExtractViewModel | undefined>(undefined);
    const [previousExtracts, setPreviousExtracts] = useState<ExtractViewModel[] | undefined>(undefined);

    useEffect(() => {
        if (!user) {
            setExtracts(undefined);
            setLatestExtract(undefined);
            setPreviousExtracts(undefined);
            return;
        }
        let isMounted = true;
        const loadExtracts = async () => {
            try {
                const data = await dataExtractsApi.getExtracts();
                if (!isMounted) return;
                const items = Array.isArray(data?.extracts) ? data.extracts : [];
                setExtracts(items);
                setLatestExtract(items[0]);
                setPreviousExtracts(items.slice(1));
            } catch (err) {
                console.error('Failed to load extracts:', err);
                if (!isMounted) return;
                setExtracts([]);
                setLatestExtract(undefined);
                setPreviousExtracts([]);
            }
        };

        loadExtracts();
        return () => {
            isMounted = false;
        };
    }, [user]);

    return (
        <article>
            <section className="main-col">
                <h1 className="h2">Paczki otwartych danych</h1>
                <p>
                    Poniżej udostępniane są zbiorcze archiwa danych o atrybutach budynków zgromadzonych na
                    platformie Colouring Poland.
                </p>
                <p>
                    Dane udostępniane są na otwartej licencji{' '}
                    <a href="https://opendatacommons.org/licenses/odbl/">
                        Open Data Commons Open Database License (ODbL)
                    </a>.
                    Korzystając z pobranych zbiorów, należy podać źródło danych oraz zachować tę samą licencję
                    dla opracowań pochodnych.
                </p>
                <p>
                    Pobierając paczki danych, akceptujesz{' '}
                    <Link to="/data-accuracy.html">zasady dokładności i wykorzystywania danych</Link>.
                </p>

                {isLoading ? (
                    <p>Sprawdzanie uprawnień...</p>
                ) : !user ? (
                    <div className="alert alert-info" role="alert">
                        Pobieranie zbiorczych paczek danych wymaga zalogowanego konta.{' '}
                        <Link to="/login.html">Zaloguj się</Link>, aby uzyskać dostęp.
                    </div>
                ) : extracts === undefined ? (
                    <p>Wczytywanie listy paczek danych...</p>
                ) : extracts.length === 0 ? (
                    <p>Obecnie brak opublikowanych paczek danych do pobrania.</p>
                ) : null}

                {user && latestExtract !== undefined ? (
                    <div>
                        <h2 className="h3">Najnowsza paczka danych</h2>
                        <ExtractDownloadLink {...latestExtract} />
                    </div>
                ) : null}

                {user && previousExtracts && previousExtracts.length > 0 ? (
                    <div>
                        <h2 className="h3">Wcześniejsze paczki danych</h2>
                        <ul>
                            {previousExtracts.map((e) => (
                                <li key={e.extract_id}>
                                    <ExtractDownloadLink {...e} />
                                </li>
                            ))}
                        </ul>
                    </div>
                ) : null}
            </section>
        </article>
    );
};

const ExtractDownloadLink: FunctionComponent<ExtractViewModel> = (props) => (
    <p><a href={props.download_path}>Wygenerowano: {props.extracted_on.toLocaleDateString('pl-PL')}</a></p>
);

export default DataExtracts;
