import React from 'react';
import { Route, Switch } from 'react-router-dom';

import 'bootstrap/dist/css/bootstrap.min.css';
import './app.css';

import { DisplayPreferencesProvider, MapApp } from './features/map';
import { LanguageProvider, SupportedLanguage } from './i18n';
import { CookieNotice, Header } from './components';
import { Building, UserVerified } from './models/building';
import { User } from './models/user';
import {
    ChangesPage,
    ContactPage,
    DataAccuracyPage,
    DataExtracts,
    LeaderboardPage,
    PrivacyPolicyPage,
    NotFound
} from './features/pages';
import {
    AuthRoute,
    PrivateRoute,
    AuthProvider,
    ForgottenPassword,
    Login,
    MyAccountPage,
    PasswordPolicyProvider,
    PublicPasswordPolicy,
    PasswordReset,
    SignUp,
    CompleteSignUp
} from './features/auth';


interface AppProps {
    user?: User;
    authPreloaded?: boolean;
    building?: Building;
    user_verified?: UserVerified;
    revisionId: string;
    passwordPolicy?: PublicPasswordPolicy;
    initialLang?: SupportedLanguage;
}

/**
 * App component
 *
 * This is the top-level stateful frontend component
 * - rendered from props, instantiated either server-side in server.js or client-side in
 *   client.js
 * - state (including user, current building) is initialised from props
 * - callbacks to update top-level state are passed down to subcomponents
 * - render method wraps a react-router switch - this drives which version of the sidebar and
 *   map or other pages are rendered, based on the URL. Use a react-router-dom <Link /> in
 *   child components to navigate without a full page reload.
 */

export const App: React.FC<AppProps> = props => {
    const mapAppPaths = ['/', '/:mode(view|edit|multi-edit)/:category/:building(\\d+)?/(history)?'];

    return (
        <LanguageProvider initialLang={props.initialLang}>
        <PasswordPolicyProvider policy={props.passwordPolicy}>
        <DisplayPreferencesProvider>
            <AuthProvider preloadedUser={props.user} authPreloaded={props.authPreloaded}>
                <Header animateLogo={false} />
                <Switch>
                    <AuthRoute exact path="/login.html" component={Login} />
                    <AuthRoute exact path="/forgotten-password.html" component={ForgottenPassword} />
                    <AuthRoute exact path="/password-reset.html" component={PasswordReset} />
                    <AuthRoute exact path="/sign-up.html" component={SignUp} />
                    <AuthRoute exact path="/complete-signup.html" component={CompleteSignUp} />
                    <PrivateRoute exact path="/my-account.html" component={MyAccountPage} />
                    <Route exact path="/privacy-policy.html" component={PrivacyPolicyPage} />
                    <Route exact path="/data-accuracy.html" component={DataAccuracyPage} />
                    <Route exact path="/data-extracts.html" component={DataExtracts} />
                    <Route exact path="/contact.html" component={ContactPage} />
                    <Route exact path="/leaderboard.html" component={LeaderboardPage} />
                    <Route exact path="/history.html" component={ChangesPage} />
                    <Route exact path={mapAppPaths} >
                        <MapApp
                            building={props.building}
                            user_verified={props.user_verified}
                            revisionId={props.revisionId}
                        />
                    </Route>
                    <Route component={NotFound} />
                </Switch>
                <CookieNotice />
            </AuthProvider>
        </DisplayPreferencesProvider>
        </PasswordPolicyProvider>
        </LanguageProvider>
    );
};
