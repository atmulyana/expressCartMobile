/**
 * https://github.com/atmulyana/expressCartMobile
 */
import { getSession, setSession } from "@/hooks/session";
import { SubmitFunctionPromise, SubmitParams } from "@/types";
import { emptyObject, noop } from "javascript-common";
import { callServer } from "./server";
import { deleteStoredData, getStoredData, storeData } from "./storage";
export { getSession };

export async function login(email: string, password: string) {
    await setSession({
        customerPresent: true,
        customerEmail: email,
    });
    if (email && password) {
        storeData("email", email).catch(noop); //Ignores errors
        storeData("password", password).catch(noop); //Ignores errors
    }
}

export async function logout(submit?: SubmitFunctionPromise | null, message?: string | null, isLoginCleared = true) {
    const done = async () => {
        if (isLoginCleared) {
            deleteStoredData("email").catch(noop); //Ignores errors
            deleteStoredData("password").catch(noop); //Ignores errors
        }
        await setSession({
            customerPresent: false,
        });
    };
    const url = '/customer/logout';

    if (submit) {
        const params: SubmitParams = {
            url,
            postData: emptyObject,
            onSubmitted: done,
        };
        if (message) params.message = message;
        return await submit(params);
    }
    
    return await callServer(url, emptyObject).then(done);
}

export async function relogin() {
    try {
        let loginEmail = await getStoredData('email'),
            loginPassword = await getStoredData('password');
        if (loginEmail && loginPassword) {
            await callServer(
                '/customer/login_action',
                {loginEmail, loginPassword}
            );
            await login(loginEmail, loginPassword);
            return true;
        }
    }
    catch {
    }

    await logout(null, null, false); //don't clear the saved login data because we can try to relogin later
    return false;
}