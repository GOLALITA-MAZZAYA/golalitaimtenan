import {useEffect, useState} from "react"
import {getUserPoints} from "../api/loyalty";

const useUserLoyaltyPoints = () => {
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState(false);
    const [points, setPoints] = useState(0);

    const getUserPointsApiCall = async () => {
        try{
            setLoading(true);
         const points = await getUserPoints();

         // 0 is a valid balance; only a missing value is an error.
         if(points === undefined || points === null){
           throw new Error('available_points missing in user/points response')
         }

         if (__DEV__) {
           console.log('user/points available_points:', points);
         }

         setPoints(points || 0)

        }catch(err){
         setError(err)

         if (__DEV__) {
           console.warn('user/points failed:', err?.message);
         }
        }finally{
          setLoading(false)
        }
    }

    useEffect(() => {
       getUserPointsApiCall();
    },[])

    return {points, loading, error}
};

export default useUserLoyaltyPoints;